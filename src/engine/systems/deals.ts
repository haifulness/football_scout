import { REFUSAL_SIGNOFF, refusedUntil } from './club-asks';
import { learnFromRefusal } from './club-read';
import { afterNo, coldUntil, hitFactor, positionFatigue } from './pitch-pressure';
import { STYLE_SIGNOFF, styleFit } from './styles';
import { characterOf, hasTrait } from './character';
import { addDays, ageOn, formatDate, isTransferWindow, type GameDate } from '../core/calendar';
import { MENTOR_PHONE_TRUST } from './mentor';
import { DEADLINE_FEE_PREMIUM, DEADLINE_SIGNOFF_BONUS } from './deadline';
import { specialtyBonus } from './goals';
import { reportBonus } from './reports';
import type { ClubId, PlayerId } from '../core/ids';
import { formatUSD, roundPrice, usd, type USD } from '../core/money';
import { Rng, clamp } from '../core/rng';
import { FORMATIONS } from '../data/formations';
import type { Club, ClubOfficial, OfficialPriorities } from '../model/club';
import { emptyEarnings, type Deal, type DealEvent, type Official, type Placement } from '../model/deal';
import { settleSigningBonuses } from './payouts';
import { canWorkWith, clubTrust, onSigningCompleted, recordStanding, recordSale, recordWeakPitch } from './employment';
import { onDealSecured, preferenceBonus } from './missions';
import { onMandateSecured, payCommission, pitchRights } from './market';
import { boardDecides, needsBoard, presidentOf } from './board';
import type { Player, Position } from '../model/player';
import type { GameState } from '../model/world-state';
import { meetingInfo, metToday } from './fieldwork';
import { estimate, fog } from './knowledge';
import { ovrAt } from './ratings';
import { ScoutingError, addLedger } from './scouting';
import { pressOnSigning } from './press';
import { unrestKeenness } from './unrest';
import { addNews } from './season';
import { positionalAverage, squadNeeds } from './squad-needs';
import { STEP_UP_RAISE, bigStepUp, brokeredWage, canAfford, executeTransfer, isNewArrival, settledOn, transferFee } from './transfers';

/**
 * Recommending a player:
 * 1. You pitch him in person to the Head Coach.
 * 2. Club-level gate: he must beat the club's average at that position (young
 *    prospects can pass on potential), and the club must be able to afford him.
 * 3. The official you pitched to decides (their priorities, your relationship).
 *    If they say no you may go over their head to the other one, once.
 * 4. Negotiations run 1–2 weeks; then the player and his club decide.
 * 5. It completes in a transfer window (or is agreed and completes when one opens). A free agent signs any time.
 */

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
const OPEN_STAGES = new Set(['negotiating', 'agreed']);

export function formationPositions(club: Club): Position[] {
  return [...new Set(FORMATIONS[club.formation].map((s) => s.position))];
}

/**
 * The position you pitch him for at this club unless you choose another: his natural one if they play it, else the
 * one he plays best among theirs, else any outfield slot. (Formation order never decides it: a striker who can also
 * play AM is pitched as a striker at a club that uses both.)
 */
export function defaultPitchPosition(p: Player, club: Club): Position {
  const positions = formationPositions(club);
  if (positions.includes(p.naturalPosition)) return p.naturalPosition;
  const playable = positions.filter((x) => (p.positions[x] ?? 0) >= 0.75).sort((a, b) => ovrAt(p, b) - ovrAt(p, a));
  return playable[0] ?? positions.find((x) => x !== 'GK') ?? positions[0]!;
}

export function clubPositionalAverage(state: GameState, club: Club, pos: Position): number {
  const squad = club.squad.map((id) => state.players[id]!);
  const { average } = positionalAverage(squad, pos);
  if (average) return average;
  // Nobody plays there regularly: use the XI starter as the bar.
  return squadNeeds(club.formation, squad).find((n) => n.position === pos)?.starterOvr ?? 50;
}

export interface GateResult {
  passes: boolean;
  prospect: boolean;
  average: number;
  ovr: number;
  reason?: string;
}

/** The above-average rule, with the prospect exception. Uses the truth: you only see estimates. */
export function gateCheck(state: GameState, p: Player, club: Club, pos: Position): GateResult {
  const average = clubPositionalAverage(state, club, pos);
  const ovr = ovrAt(p, pos);
  // Rival scouts chasing this need (they read the paper too) put other names in front of the club: the bar rises.
  const circling = competition(state, club.id, pos);
  if (ovr > average + circling) return { passes: true, prospect: false, average, ovr };
  const young = ageOn(p.birthDate, state.date) <= 21;
  if (ovr > average && !young)
    return { passes: false, prospect: false, average, ovr, reason: `Other scouts have brought us names at ${pos}. We need someone clearly better than that.` };
  const prospectOk = young && p.hidden.potential > average + circling && (club.acceptsProspects === 'yes' || (club.acceptsProspects === 'prodigies' && p.isProdigy));
  if (prospectOk) return { passes: true, prospect: true, average, ovr };
  const reason =
    young && club.acceptsProspects === 'never'
      ? `He isn't better than what we have at ${pos}, and we don't take on projects.`
      : young && club.acceptsProspects === 'prodigies'
        ? `He isn't better than what we have at ${pos}. We'd only gamble on a genuine prodigy.`
        : `He isn't better than what we already have at ${pos}.`;
  return { passes: false, prospect: false, average, ovr, reason };
}

/** Rival scouts chasing a club's need at a position after reading about it: each raises the bar by a point. */
export function competition(state: GameState, clubId: ClubId, pos: Position): number {
  return state.rivals.filter((r) => r.pursuit?.lead === pos && r.pursuit.clubId === clubId).length;
}

/** How well a player matches what an official cares about, 0–1 per priority. */
function fitness(state: GameState, p: Player, club: Club, pos: Position, fee: USD): Record<keyof OfficialPriorities, number> {
  const avg = clubPositionalAverage(state, club, pos);
  const ovr = ovrAt(p, pos);
  const need =
    squadNeeds(
      club.formation,
      club.squad.map((id) => state.players[id]!),
    ).find((n) => n.position === pos)?.severity ?? 0;
  const age = ageOn(p.birthDate, state.date);
  return {
    tacticalFit: clamp(0.4 + need * 0.6, 0, 1),
    currentAbility: clamp((ovr - avg) / 10 + 0.5, 0, 1),
    potential: clamp((p.hidden.potential - avg) / 15 + 0.3, 0, 1),
    value: club.transferBudget > 0 ? clamp(1 - fee / club.transferBudget, 0, 1) : fee === 0 ? 1 : 0,
    resale: age <= 23 ? 1 : age <= 26 ? 0.6 : age <= 29 ? 0.3 : 0.1,
    marketing: clamp(Math.log10(Math.max(p.value, 1000)) / 8 + (p.isProdigy ? 0.3 : 0) + (hasTrait(p, 'media-darling') ? 0.25 : 0), 0, 1),
    personality: personalityScore(p),
  };
}

/** What a Head Coach makes of the man (his club knows him): steadiness, plus what his character adds or costs. */
export function personalityScore(p: Player): number {
  const t = characterOf(p);
  const nudge = (t.includes('professional') ? 0.2 : 0) + (t.includes('leader') ? 0.15 : 0) - (t.includes('hothead') ? 0.3 : 0);
  return clamp(p.hidden.consistency / 20 + nudge, 0, 1);
}

/** Chance that this official signs off, 0–1. */
/** Trust a club needs in you before its Head Coach takes a pitch by phone. */
export const REMOTE_PITCH_TRUST = 60;
/** A call convinces a little less than sitting across the desk (on the sign-off odds' log scale: about 6 points at even odds). */
const REMOTE_PITCH_PENALTY = 0.25;

/** Whether you can pitch to this club by phone: only clubs you work for, once they trust you enough. */
export function remotePitchCheck(state: GameState, clubId: ClubId): { ok: boolean; trust: number; reason?: string } {
  const trust = clubTrust(state, clubId);
  if (!canWorkWith(state, clubId).ok) return { ok: false, trust, reason: 'Only clubs you work for take pitches by phone.' };
  const need = state.scout?.mentor ? MENTOR_PHONE_TRUST : REMOTE_PITCH_TRUST;
  if (trust < need) return { ok: false, trust, reason: `Pitching by phone opens at standing ${need} (now ${trust}).` };
  return { ok: true, trust };
}

export function signOffProbability(state: GameState, o: ClubOfficial, p: Player, club: Club, pos: Position, fee: USD, remote = false): number {
  const fit = fitness(state, p, club, pos, fee);
  let num = 0;
  let den = 0;
  for (const k of Object.keys(o.priorities) as (keyof OfficialPriorities)[]) {
    num += o.priorities[k] * fit[k];
    den += o.priorities[k];
  }
  const match = num / den;
  const scout = state.scout!;
  const relationship = scout.relationships[o.id] ?? 0;
  // Your record at the club. The coach's relationship and report accuracy have their own terms (above, and in
  // reportBonus), so standing's share of them isn't counted again.
  const record = recordStanding(state, club.id);
  // Pitching exactly what the club described in a discussed brief helps.
  const brief = preferenceBonus(state, p, club, pos);
  // A coach tired of names at this position, and a club that knows your record, weigh on the answer.
  const pressure = (1 - positionFatigue(state, club.id, pos).cut) * hitFactor(state, club.id);
  return pressure * sigmoid(
    (match - 0.5) * 6 +
      (relationship - 25) / 22 +
      record / 40 +
      (scout.skills.negotiation - 10) * 0.05 -
      (o.stubbornness - 50) / 40 +
      brief +
      reportBonus(state, p.id, pos) +
      specialtyBonus(state, p, pos) +
      styleFit(state, p, club, pos) * STYLE_SIGNOFF -
      (refusedUntil(state, o.id) !== undefined ? REFUSAL_SIGNOFF : 0) +
      (state.deadline ? DEADLINE_SIGNOFF_BONUS : 0) -
      (remote ? REMOTE_PITCH_PENALTY : 0),
  );
}

/** Chance the player (and his club) agree once the buying club is on board, 0–1. */
export function playerChance(state: GameState, deal: Deal): number {
  const p = state.players[deal.playerId];
  if (!p) return 0;
  const buyer = state.clubs[deal.clubId]!;
  const seller = p.clubId ? state.clubs[p.clubId] : undefined;
  const rapport = state.scout?.rapport[p.id] ?? 0;
  const tierGap = seller ? seller.tier - buyer.tier : 1; // positive: stepping up
  const ambitious = p.hidden.ambition >= 15;
  const raise = p.wage > 0 ? deal.wage / p.wage : 2;
  let x = 0.6 + rapport / 30 + tierGap * (tierGap > 0 ? 0.6 : 1.1) + (raise >= 1.3 ? 0.5 : 0);
  // Taking a pay cut to move makes him a little less keen (up to a 25% cut).
  if (raise < 1) x -= (1 - raise) * 2;
  if (ambitious && tierGap < 0) x -= 1;
  // A loyal man needs a real reason to leave; a mercenary goes where the money is.
  if (seller && hasTrait(p, 'loyal')) x -= 0.7;
  if (hasTrait(p, 'mercenary')) x += raise >= 1.3 ? 0.6 : -0.4;
  if (!seller) x += 0.8; // free agents want a club
  if (isNewArrival(p, state.date)) x -= 0.8; // he's only just unpacked
  x += unrestKeenness(p, state.date); // the paper says he wants out, and it's true
  if (deal.mandateId !== undefined) x += 1; // his club is pushing him out
  else if (deal.forEmployer) x += 0.5; // his club is open to offers
  if (deal.represented) x += 0.6; // you speak for him
  // Offering more than he asked makes him keener (up to +50% over his demand counts).
  if (deal.wageDemand && deal.wage > deal.wageDemand) x += clamp((deal.wage / deal.wageDemand - 1) * 2.4, 0, 1.2);
  return clamp(sigmoid(x), 0.03, 0.97);
}

/**
 * A player in his first season at a new club won't move again unless the club is much bigger or the wage much
 * higher. Even then, he's only just settled, so he takes some persuading (see playerChance).
 */
export function newArrivalCheck(state: GameState, p: Player, club: Club, pos: Position, wage?: USD): { ok: boolean; reason?: string } {
  if (!isNewArrival(p, state.date)) return { ok: true };
  const demand = brokeredWage(state, p, club);
  const offer = clamp(wage ?? demand, demand, Math.max(demand, wageCeiling(state, p, club, pos)));
  if (bigStepUp(state, p, club, usd(Math.round(offer)))) return { ok: true };
  const from = state.clubs[p.clubId!]!;
  return {
    ok: false,
    reason: `${p.firstName} ${p.lastName} only joined ${from.name} on ${formatDate(p.joinedOn!)} and won't move again before ${formatDate(settledOn(p)!)}, unless it's a much bigger club (two tiers up) or ${Math.round((STEP_UP_RAISE - 1) * 100)}% more in wages.`,
  };
}

export interface PitchArgs {
  playerId: PlayerId;
  clubId: ClubId;
  position: Position;
  to: Official;
  /** Weekly wage to offer him: at least his demand, at most the club's ceiling. Defaults to his demand. */
  wage?: USD;
  /** By phone instead of in person: no trip and no meeting fee, once the club trusts you (see remotePitchCheck). */
  remote?: boolean;
  /** One of your assistants pitches on a brief you handed him: he goes himself (his expenses cover it). */
  delegate?: number;
}

const officialOf = (club: Club, _who: Official) => club.headCoachId;
const roleName = (_who: Official) => 'Head Coach';

function log(deal: Deal, date: GameDate, text: string, tone: 'good' | 'bad' | 'neutral' = 'neutral') {
  deal.log.push({ date, text, tone });
}

/**
 * The most the club will pay him a week: what it agreed in a discussed brief for this
 * position, or otherwise half as much again as he asks.
 */
export function wageCeiling(state: GameState, p: Player, club: Club, pos: Position): USD {
  const demand = brokeredWage(state, p, club);
  const brief = state.missions.find((m) => m.status === 'active' && m.clubId === club.id && m.position === pos && m.preferences);
  return usd(Math.max(demand, brief ? brief.preferences!.maxWage : Math.round(demand * 1.5)));
}

/** The fee for a player you bring to a club: a mandate's asking price, or the market fee (more on deadline day). */
export function pitchFee(state: GameState, p: Player, askingFee?: USD): USD {
  if (askingFee !== undefined) return askingFee;
  const fee = transferFee(state, p);
  return state.deadline ? roundPrice(fee * DEADLINE_FEE_PREMIUM) : fee;
}

/** After a no, how long before you may pitch him to that club again (unless something changes first). */
export const REPITCH_DAYS = 180;
/** How much your read on him must rise to justify asking the coach again early. */
export const REPITCH_ESTIMATE_GAIN = 5;

export interface RepitchCheck {
  ok: boolean;
  /** What changed, when you may try again. */
  because?: string;
  /** When the waiting period ends. */
  from: GameDate;
  /** What would let you try again sooner. */
  conditions: string[];
}

/**
 * May you pitch a player to a club that turned him down? The reason decides: a club-level no (money, his
 * level, prospect policy) lifts once those checks pass again; a coach's no needs six months, or a reason to
 * think again (a new coach, a better read on him, a brief for his position, or him becoming a free agent).
 */
export function repitchCheck(state: GameState, deal: Deal): RepitchCheck {
  const p = state.players[deal.playerId];
  const club = state.clubs[deal.clubId]!;
  const from = addDays(deal.openedOn, REPITCH_DAYS);
  const met: string[] = [];
  const conditions: string[] = [];
  if (state.date >= from) met.push('six months have passed');
  if (!p) return { ok: false, from, conditions: [] };
  if (deal.sellingClubId) {
    if (!p.clubId) met.push("he's a free agent now");
    else conditions.push('he becomes a free agent');
  }
  if (deal.boardBlocked) {
    const pres = presidentOf(state, club);
    if (pres && deal.boardPolicy && pres.policy !== deal.boardPolicy) met.push('the board has changed direction');
    else conditions.push('the board changes direction');
    if (!needsBoard(state, club, pitchFee(state, p), brokeredWage(state, p, club))) met.push('the fee no longer needs the board');
    else conditions.push('the money no longer needs the board');
  } else if (deal.clubLevelRejection) {
    const gate = gateCheck(state, p, club, deal.position);
    const afford = canAfford(state, club, pitchFee(state, p), brokeredWage(state, p, club));
    if (gate.passes && afford.ok) met.push("the club's reasons no longer apply");
    else conditions.push(afford.ok ? 'he reaches their level' : 'they can afford him');
  } else {
    if (deal.rejectedBy && club.headCoachId !== deal.rejectedBy) met.push('the coach who said no has gone');
    else if (deal.rejectedBy) conditions.push('the coach changes');
    if (deal.estimateThen !== undefined) {
      const target = deal.estimateThen + REPITCH_ESTIMATE_GAIN;
      const now = estimate(fog(state, p).positions[deal.position]);
      if (now >= target) met.push(`your read on him is up to ${now}`);
      else conditions.push(`your read on him reaches ${target}`);
    }
    // Only a brief posted after the no gives a reason to ask again (not the one he was turned down for).
    if (state.missions.some((m) => m.clubId === club.id && m.position === deal.position && m.postedOn > deal.openedOn && (m.status === 'offered' || m.status === 'active')))
      met.push(`they posted a ${deal.position} brief`);
    else conditions.push(`they post a ${deal.position} brief`);
  }
  return { ok: met.length > 0, because: met[0], from, conditions };
}

export function repitchMessage(deal: Deal, r: RepitchCheck): string {
  const sooner = r.conditions.length ? `, or sooner if ${r.conditions.join(', or ')}` : '';
  return `They said no on ${formatDate(deal.openedOn)}. You can pitch him again from ${formatDate(r.from)}${sooner}.`;
}

/** A one-day pitch, in person or (for trusting clubs) by phone. Returns the deal (new, or the existing one for a second pitch). */
export function pitch(state: GameState, args: PitchArgs): Deal {
  const scout = state.scout;
  if (!scout) throw new ScoutingError('Set up your scout first.');
  const p = state.players[args.playerId];
  const club = state.clubs[args.clubId];
  if (!p || !club) throw new ScoutingError('That player or club no longer exists.');
  if (p.clubId === club.id) throw new ScoutingError(`He already plays for ${club.name}.`);
  const rights = pitchRights(state, p, club);
  if (!rights.ok) throw new ScoutingError(rights.reason);
  if (!formationPositions(club).includes(args.position)) throw new ScoutingError(`${club.name} don't use a ${args.position} in their ${club.formation}.`);
  const arrival = newArrivalCheck(state, p, club, args.position, args.wage);
  if (!arrival.ok) throw new ScoutingError(arrival.reason!);
  const cold = coldUntil(state, club.headCoachId);
  if (cold !== undefined) throw new ScoutingError(`The coach at ${club.name} has stopped taking your pitches after too many noes. Try again from ${formatDate(cold)}.`);

  const existing = state.deals.find((d) => d.playerId === p.id && d.clubId === club.id && (OPEN_STAGES.has(d.stage) || d.stage === 'rejected'));
  if (existing && OPEN_STAGES.has(existing.stage)) throw new ScoutingError('You already have a deal in progress for him with this club.');
  const again = existing ? repitchCheck(state, existing) : undefined;
  if (again && !again.ok) throw new ScoutingError(repitchMessage(existing!, again));

  const officialId = officialOf(club, args.to);
  const o = state.officials[officialId]!;
  const info = meetingInfo(state, { kind: 'official', id: officialId });
  const delegate = args.delegate !== undefined ? state.assistants.find((a) => a.id === args.delegate) : undefined;
  if (delegate) {
    // He travels and takes the meeting himself.
  } else if (!info.allowed) throw new ScoutingError(`The ${roleName(args.to)} won't see a scout of your standing yet (needs reputation ${info.requiredReputation}).`);
  const remote = !!args.remote;
  if (delegate) {
    // No trip or meeting fee for you.
  } else if (remote) {
    const check = remotePitchCheck(state, club.id);
    if (!check.ok) throw new ScoutingError(check.reason!);
  } else {
    if (!info.inPlace) throw new ScoutingError(`You need to be in ${state.cities[club.cityId]!.name} to pitch in person.`);
    // Already in the room with him today: put another name forward at no extra cost.
    if (!metToday(state, officialId)) {
      if (scout.money < info.cost) throw new ScoutingError(`The pitch meeting costs ${formatUSD(info.cost)} but you only have ${formatUSD(scout.money)}.`);
      addLedger(state, { amount: usd(-info.cost), kind: 'meeting', label: `Pitch: ${p.firstName} ${p.lastName} to ${club.name} (${roleName(args.to)})` });
    }
  }
  if (!delegate) scout.lastMet[officialId] = state.date;

  const deal: Deal = {
    id: state.counters.deal++,
    playerId: p.id,
    clubId: club.id,
    sellingClubId: p.clubId,
    position: args.position,
    stage: 'rejected',
    pitchedTo: [],
    prospect: false,
    openedOn: state.date,
    fee: rights.mandate ? rights.mandate.askingFee : transferFee(state, p),
    mandateId: rights.mandate?.id,
    represented: rights.represented,
    open: rights.open || undefined,
    forEmployer: rights.forEmployer || undefined,
    delegatedTo: delegate?.id,
    wage: brokeredWage(state, p, club),
    estimateThen: estimate(fog(state, p).positions[args.position]),
    log: [],
  };
  state.deals.unshift(deal);
  deal.pitchedTo.push(args.to);
  if (again) log(deal, state.date, `Trying again: ${again.because}.`);
  log(deal, state.date, `${delegate ? `Your assistant ${delegate.firstName} ${delegate.lastName} pitched` : 'Pitched'} ${p.firstName} ${p.lastName} as a ${args.position} to the ${roleName(args.to)}, ${o.firstName} ${o.lastName}${remote ? ', by phone' : ''}.`);

  // Club-level checks: ability (or potential) and money.
  const gate = gateCheck(state, p, club, args.position);
  if (!gate.passes) {
    deal.stage = 'rejected';
    deal.clubLevelRejection = true;
    deal.reason = gate.reason;
    scout.relationships[officialId] = clamp((scout.relationships[officialId] ?? 0) - 3, 0, 100);
    recordWeakPitch(state, club.id);
    log(deal, state.date, `Rejected: "${gate.reason}"`, 'bad');
    coldAfterNo(state, deal, club, officialId);
    // At least now you know what they have there, and he may say where he'd rather spend.
    const tip = learnFromRefusal(state, club, args.position, gate.reason?.includes("isn't better") ?? false, 0.6);
    if (tip) log(deal, state.date, tip, 'neutral');
    return deal;
  }
  deal.prospect = gate.prospect;
  deal.fee = pitchFee(state, p, rights.mandate?.askingFee);
  deal.wageDemand = brokeredWage(state, p, club);
  deal.wage = usd(Math.round(clamp(args.wage ?? deal.wageDemand, deal.wageDemand, wageCeiling(state, p, club, args.position))));
  const afford = canAfford(state, club, deal.fee, deal.wage);
  if (!afford.ok) {
    deal.stage = 'rejected';
    deal.clubLevelRejection = true;
    deal.reason = afford.reason;
    log(deal, state.date, `Rejected: "${afford.reason}"`, 'bad');
    return deal;
  }

  // The official decides.
  const rng = Rng.derive(state.seed, `signoff:${deal.id}:${args.to}`);
  const chance = signOffProbability(state, o, p, club, args.position, deal.fee, remote);
  const coachYes = rng.next() < chance;
  if (coachYes && needsBoard(state, club, deal.fee, deal.wage)) {
    const board = boardDecides(state, deal, p, club);
    if (!board.backed) {
      // The coach wanted him: that still counts with the coach.
      scout.relationships[officialId] = clamp((scout.relationships[officialId] ?? 0) + (remote ? 1 : 2), 0, 100);
      deal.stage = 'rejected';
      deal.clubLevelRejection = true;
      deal.boardBlocked = true;
      deal.boardPolicy = presidentOf(state, club)?.policy;
      deal.reason = board.text;
      log(deal, state.date, `The ${roleName(args.to)} wants him.`, 'good');
      log(deal, state.date, board.text, 'bad');
      return deal;
    }
    log(deal, state.date, board.text, 'good');
  }
  if (coachYes) {
    deal.stage = 'negotiating';
    deal.reason = undefined;
    deal.signOff = { by: args.to, date: state.date };
    deal.resolvesOn = addDays(state.date, rng.int(7, 14));
    deal.chance = playerChance(state, deal);
    // A yes in person builds the relationship more than one over the phone.
    scout.relationships[officialId] = clamp((scout.relationships[officialId] ?? 0) + (remote ? 1 : 3), 0, 100);
    log(
      deal,
      state.date,
      `Signed off by the ${roleName(args.to)}${gate.prospect ? ' as a prospect' : ''}. Negotiating with ${p.clubId ? state.clubs[p.clubId]!.name : 'the player'}: fee ${formatUSD(deal.fee)}, ${formatUSD(deal.wage)}/wk.`,
      'good',
    );
  } else {
    deal.stage = 'rejected';
    deal.rejectedBy = officialId;
    deal.reason = `The ${roleName(args.to)} wasn't convinced.`;
    log(deal, state.date, `The ${roleName(args.to)} turned it down.`, 'bad');
    // Every name he turns down wears on him a little (more over the phone).
    scout.relationships[officialId] = clamp((scout.relationships[officialId] ?? 0) - (remote ? 2 : 1), 0, 100);
    coldAfterNo(state, deal, club, officialId);
    const tip = learnFromRefusal(state, club, args.position, false, 0.35);
    if (tip) log(deal, state.date, tip, 'neutral');
  }
  return deal;
}

/** Too many noes in a month: the coach stops taking your pitches for a while. */
function coldAfterNo(state: GameState, deal: Deal, club: Club, officialId: ClubOfficial['id']) {
  const until = afterNo(state, club.id, officialId);
  if (until === undefined) return;
  log(deal, state.date, `That's one name too many: the coach at ${club.name} stops taking your pitches until ${formatDate(until)}.`, 'bad');
  addNews(state, {
    date: state.date,
    kind: 'career',
    forYou: true,
    title: `The coach at ${club.name} stops returning your calls`,
    body: `Too many names he didn't want in a month. He won't take your pitches until ${formatDate(until)}. Next time, bring fewer, better players.`,
    clubIds: [club.id],
  });
}

const EVENT_TITLE: Record<DealEvent['kind'], string> = {
  completed: 'Deal done',
  agreed: 'Terms agreed',
  failed: 'Deal failed',
  hijacked: 'Deal hijacked',
  collapsed: 'Deal off',
};

function event(state: GameState, deal: Deal, kind: DealEvent['kind'], text: string) {
  state.pendingDealEvents.push({ dealId: deal.id, kind, playerId: deal.playerId, clubId: deal.clubId, text });
  const p = state.players[deal.playerId];
  const club = state.clubs[deal.clubId];
  addNews(state, {
    date: state.date,
    kind: 'career',
    title: `${EVENT_TITLE[kind]}: ${p ? `${p.firstName} ${p.lastName}` : 'your player'} → ${club?.name ?? 'the club'}`,
    body: text,
    clubIds: club ? [club.id] : undefined,
    playerIds: p ? [p.id] : undefined,
  });
}

/** Another club signed the player: your deal is dead. */
export function hijackDeal(state: GameState, deal: Deal, reason: string) {
  const p = state.players[deal.playerId];
  deal.stage = 'hijacked';
  deal.reason = reason;
  log(deal, state.date, `Hijacked: ${reason}`, 'bad');
  event(state, deal, 'hijacked', p ? `${p.firstName} ${p.lastName}: ${reason}` : reason);
}

/** A move can be registered now: a window is open, or he's a free agent (they can sign any time). */
export const canRegister = (deal: Deal, date: GameDate) => isTransferWindow(date) || !deal.sellingClubId;

/** Daily: resolve negotiations, complete agreed deals when they can be registered, notice hijacks. */
export function resolveDeals(state: GameState, date: GameDate) {
  for (const deal of state.deals) {
    if (!OPEN_STAGES.has(deal.stage)) continue;
    const p = state.players[deal.playerId];
    const buyer = state.clubs[deal.clubId]!;
    if (!p) {
      deal.stage = 'collapsed';
      deal.reason = 'He retired.';
      log(deal, date, 'Deal off: he retired.', 'bad');
      event(state, deal, 'collapsed', deal.reason);
      continue;
    }
    if (p.clubId !== deal.sellingClubId) {
      if (!p.clubId) {
        // Released: he's now a free agent, which only makes it cheaper.
        deal.sellingClubId = undefined;
        deal.fee = usd(0);
        log(deal, date, 'He was released by his club: now a free transfer.', 'good');
      } else {
        hijackDeal(state, deal, `${state.clubs[p.clubId]!.name} signed him first.`);
        continue;
      }
    }
    deal.chance = playerChance(state, deal);

    if (deal.stage === 'negotiating' && deal.resolvesOn !== undefined && date >= deal.resolvesOn) {
      const rng = Rng.derive(state.seed, `deal:${deal.id}:resolve`);
      if (rng.next() < deal.chance) {
        if (canRegister(deal, date)) completeDeal(state, deal, date);
        else {
          deal.stage = 'agreed';
          if (deal.mandateId !== undefined) onMandateSecured(state, deal);
          else onDealSecured(state, deal);
          log(deal, date, 'Terms agreed. The move goes through when the transfer window opens.', 'good');
          event(state, deal, 'agreed', `${p.firstName} ${p.lastName} agrees to join ${buyer.name} when the window opens.`);
        }
      } else {
        deal.stage = 'failed';
        deal.reason =
          deal.sellingClubId && deal.mandateId === undefined && !deal.forEmployer && rng.chance(0.4)
            ? `${state.clubs[deal.sellingClubId]!.name} wouldn't sell.`
            : `He decided to stay where he is.`;
        log(deal, date, `Collapsed: ${deal.reason}`, 'bad');
        event(state, deal, 'failed', `${p.firstName} ${p.lastName}: ${deal.reason}`);
      }
    } else if (deal.stage === 'agreed' && canRegister(deal, date)) {
      completeDeal(state, deal, date);
    }
  }
}

function completeDeal(state: GameState, deal: Deal, date: GameDate) {
  const p = state.players[deal.playerId]!;
  const buyer = state.clubs[deal.clubId]!;
  const afford = canAfford(state, buyer, deal.fee, deal.wage);
  if (!afford.ok) {
    deal.stage = 'collapsed';
    deal.reason = 'The club can no longer afford him.';
    log(deal, date, `Collapsed: ${deal.reason}`, 'bad');
    event(state, deal, 'collapsed', `${p.firstName} ${p.lastName}: ${deal.reason}`);
    return;
  }
  const average = clubPositionalAverage(state, buyer, deal.position);
  const ovr = ovrAt(p, deal.position);
  const from = deal.sellingClubId ? state.clubs[deal.sellingClubId] : undefined;
  executeTransfer(state, p, buyer, deal.fee, deal.wage, date);
  deal.stage = 'completed';
  deal.completedOn = date;
  if (deal.mandateId !== undefined || deal.forEmployer) {
    // A sale for a client or your employer: commission (with a brief), no placement (the buyer didn't hire you).
    if (deal.mandateId !== undefined) {
      onMandateSecured(state, deal);
      payCommission(state, deal);
    } else if (from) {
      recordSale(state, from.id);
      const coach = from.headCoachId;
      state.scout!.relationships[coach] = clamp((state.scout!.relationships[coach] ?? 0) + 3, 0, 100);
    }
    log(
      deal,
      date,
      `HERE WE GO! ${p.firstName} ${p.lastName} joins ${buyer.name} for ${formatUSD(deal.fee)}. Sale completed for ${from?.name ?? 'your client'}.`,
      'good',
    );
    event(
      state,
      deal,
      'completed',
      `${p.firstName} ${p.lastName} sold to ${buyer.name} for ${formatUSD(deal.fee)}.${deal.mandateId !== undefined ? ' Commission paid.' : ` ${from?.name ?? 'Your club'} are glad of the money.`}`,
    );
    pressOnSigning(state, { playerId: p.id, playerName: `${p.firstName} ${p.lastName}`, clubId: buyer.id, fee: deal.fee, value: p.value }, date);
    addNews(state, {
      date,
      kind: 'transfer',
      title: `Here we go: ${p.firstName} ${p.lastName} to ${buyer.name}`,
      body: `${from?.name ?? 'His club'} sell ${p.firstName} ${p.lastName} to ${buyer.name} for ${formatUSD(deal.fee)}, brokered by scout ${state.scout!.name}.`,
      countryId: buyer.countryId,
      clubIds: from ? [buyer.id, from.id] : [buyer.id],
      playerIds: [p.id],
    });
    return;
  }
  const placement: Placement = {
    id: state.placements.length,
    dealId: deal.id,
    playerId: p.id,
    clubId: buyer.id,
    position: deal.position,
    signedOn: date,
    expiresOn: p.contractUntil!,
    fee: deal.fee,
    ovrGap: ovr - average,
    prospect: deal.prospect,
    nationality: p.nationality,
    age: ageOn(p.birthDate, date),
    free: !deal.sellingClubId,
    mode: state.scout!.employment.mode === 'fulltime' ? 'fulltime' : 'freelance',
    open: deal.open || undefined,
    bonus: usd(0),
    bonusPaid: false,
    earnings: emptyEarnings(),
  };
  state.placements.push(placement);
  pressOnSigning(state, { playerId: p.id, playerName: `${p.firstName} ${p.lastName}`, clubId: buyer.id, fee: deal.fee, value: p.value }, date);
  settleSigningBonuses(state);
  onSigningCompleted(state, buyer.id);
  onDealSecured(state, deal);
  const scout = state.scout!;
  // Reputation builds steadily: about +2 for a lower-league signing, +3 mid-table, up to +4 for a top-flight one that clearly beats the average,
  // and less the better known you already are (about a third as much at 50, a tenth at 80), so the top of the game takes a career to reach.
  // A fraction of a point becomes a whole one by chance, so famous scouts don't get +1 for every signing.
  const raw = (0.8 + (6 - buyer.tier) * 0.4 + clamp(placement.ovrGap / 5, 0, 1)) * Math.pow(1 - scout.reputation / 100, 1.5);
  const repGain = Math.floor(raw) + (Rng.derive(state.seed, `rep:${deal.id}`).chance(raw - Math.floor(raw)) ? 1 : 0);
  scout.reputation = clamp(scout.reputation + repGain, 0, 100);
  log(
    deal,
    date,
    `HERE WE GO! ${p.firstName} ${p.lastName} signs for ${buyer.name}${deal.fee ? ` for ${formatUSD(deal.fee)}` : ' on a free'}. Reputation +${repGain}.`,
    'good',
  );
  event(
    state,
    deal,
    'completed',
    `${p.firstName} ${p.lastName} joins ${buyer.name}${from ? ` from ${from.name}` : ''}.${placement.bonus ? ` Signing bonus ${formatUSD(placement.bonus)}.` : ' Prospect: no signing bonus.'}`,
  );
  addNews(state, {
    date,
    kind: 'transfer',
    title: `Here we go: ${p.firstName} ${p.lastName} to ${buyer.name}`,
    body: `${buyer.name} complete the signing of ${p.firstName} ${p.lastName}${from ? ` from ${from.name}` : ' on a free transfer'}${deal.fee ? ` for ${formatUSD(deal.fee)}` : ''}, recommended by scout ${scout.name}.`,
    countryId: buyer.countryId,
    clubIds: from ? [buyer.id, from.id] : [buyer.id],
    playerIds: [p.id],
  });
}
