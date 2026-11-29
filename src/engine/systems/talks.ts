import { addDays, formatDate, type GameDate } from '../core/calendar';
import { formatUSD, usd } from '../core/money';
import { clamp } from '../core/rng';
import type { Deal } from '../model/deal';
import type { TraitId } from '../model/player';
import type { GameState } from '../model/world-state';
import { hasTrait, knownTraits } from './character';
import { canAfford, isNewArrival } from './transfers';
import { wageCeiling } from './deals';
import { meetingInfo } from './fieldwork';
import { ovrAt } from './ratings';
import { positionalAverage } from './squad-needs';
import { ScoutingError } from './scouting';
import { unrestKeenness } from './unrest';

/**
 * Talks between a club and the player you brought them. The player's odds of saying yes are a sum of reasons, each
 * named here, so the deal can show what's helping and what's holding him back, and you can see when to step in.
 */

export type TalkFactorKey = 'step' | 'pay' | 'rapport' | 'loyal' | 'mercenary' | 'settled' | 'unrest' | 'free' | 'pushed' | 'represented' | 'minutes' | 'seller';

export interface TalkFactor {
  key: TalkFactorKey;
  /** What it says when it's helping, or holding him back. */
  label: string;
  value: number;
  /** You'd know about it (a trait you haven't uncovered is a mystery). */
  known: boolean;
}

/** What selling him the project adds to the step, and giving him time to a loyal or settled man. */
const PROJECT_LIFT = 0.6;
const TIME_LIFT = 0.4;
/** A coach's promise of minutes. */
const PROMISE_LIFT = 0.6;
const PROMISE_COST = 3;
/** Giving him time keeps talks open this much longer. */
const TIME_DAYS = 7;
/** Asking the club to go higher costs this with its coach. */
const RAISE_COST = 4;
/** He'll take a call about the project instead of a meeting once he trusts you this much. */
const PHONE_RAPPORT = 40;

/**
 * Where the sum starts. The factors are centred so that an ordinary objection reads below zero; the base is set so
 * game time and the seller (added later) leave the average odds where they were.
 */
export const TALK_BASE = 1.6;
/** A factor this far below zero is an objection worth a status line. */
export const OBJECTION = -0.25;

const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
const traitKnown = (state: GameState, deal: Deal, t: TraitId) => {
  const p = state.players[deal.playerId]!;
  return knownTraits(state, p).includes(t);
};

/** Every reason in his decision, as it stands today. */
export function talkFactors(state: GameState, deal: Deal): TalkFactor[] {
  const p = state.players[deal.playerId];
  if (!p) return [];
  const buyer = state.clubs[deal.clubId]!;
  const seller = p.clubId ? state.clubs[p.clubId] : undefined;
  const rapport = state.scout?.rapport[p.id] ?? 0;
  const tierGap = seller ? seller.tier - buyer.tier : 1; // positive: stepping up
  const ambitious = p.hidden.ambition >= 15;
  const raise = p.wage > 0 ? deal.wage / p.wage : 2;
  const out: TalkFactor[] = [];
  const add = (key: TalkFactorKey, value: number, good: string, bad: string, known = true) => {
    if (Math.abs(value) > 1e-9) out.push({ key, value, label: value >= 0 ? good : bad, known });
  };

  const moved = deal.moves ?? {};
  // The step: up is exciting, down is a worry (more so for an ambitious man). You can sell him the project.
  add('step', tierGap * (tierGap > 0 ? 0.6 : 1.1) - (ambitious && tierGap < 0 ? 1 : 0) + (moved.project !== undefined ? PROJECT_LIFT : 0), 'Excited by the step up', 'Doubts the step down');
  // The money: a real raise helps, a pay cut hurts, and offering over his demand helps more.
  let pay = (raise >= 1.3 ? 0.5 : 0) - (raise < 1 ? (1 - raise) * 2 : 0) - 0.3;
  if (deal.wageDemand && deal.wage > deal.wageDemand) pay += clamp((deal.wage / deal.wageDemand - 1) * 2.4, 0, 1.2);
  add('pay', pay, 'Happy with the money', 'Salary below his hopes');
  add('rapport', rapport / 30 - 0.5, 'Trusts you', 'Unsure about you');
  const time = moved.time !== undefined ? TIME_LIFT : 0;
  if (seller && hasTrait(p, 'loyal')) add('loyal', -0.7 + time, 'Coming round to leaving', 'Attached to his club', traitKnown(state, deal, 'loyal'));
  if (hasTrait(p, 'mercenary')) add('mercenary', raise >= 1.3 ? 0.6 : -0.4, 'Likes the money', 'Chasing more money', traitKnown(state, deal, 'mercenary'));
  if (isNewArrival(p, state.date)) add('settled', -0.8 + time, 'Coming round to moving again', 'Only just settled');
  add('unrest', unrestKeenness(p, state.date), 'Unhappy where he is', '');
  if (!seller) add('free', 0.8, 'Wants a club', '');
  if (deal.mandateId !== undefined) add('pushed', 1, 'His club is pushing him out', '');
  else if (deal.forEmployer) add('pushed', 0.5, 'His club is open to offers', '');
  if (deal.represented) add('represented', 0.6, 'You speak for him', '');
  // Game time: how he compares with the best the buyer already has there. A coach's promise eases it.
  const others = buyer.squad.map((id) => state.players[id]!).filter((x) => x.id !== p.id && (x.positions[deal.position] ?? 0) >= 0.75);
  const best = Math.max(0, ...others.map((x) => ovrAt(x, deal.position)));
  const diff = ovrAt(p, deal.position) - best;
  const mine = state.scout?.employment.mode === 'freelance' ? state.scout.employment.clients.includes(buyer.id) : state.scout?.employment.clubId === buyer.id;
  const knowsSquad = mine || (state.scout?.relationships[buyer.headCoachId] ?? 0) >= 15;
  add('minutes', (diff <= -3 ? -0.5 : diff < 3 ? -0.2 : 0.3) + (moved.promise !== undefined ? PROMISE_LIFT : 0), 'Expects to start', 'Worried about game time', knowsSquad);
  // His club: a starter is hard to prise away, a squad player less so, and a smaller club knows it can't hold him.
  if (seller && deal.mandateId === undefined && !deal.forEmployer) {
    const sellerSquad = seller.squad.map((id) => state.players[id]!);
    const starter = ovrAt(p, p.naturalPosition) >= positionalAverage(sellerSquad, p.naturalPosition).average;
    add('seller', (starter ? -0.4 : -0.1) + (tierGap > 0 ? 0.2 : 0) + (moved.time !== undefined ? 0.3 : 0), 'His club will let him go', 'Club dragging its feet');
  }
  return out;
}

/** His odds of saying yes. */
export function oddsFrom(factors: TalkFactor[]): number {
  return clamp(sigmoid(TALK_BASE + factors.reduce((s, f) => s + f.value, 0)), 0.03, 0.97);
}

export type TalkStatus = 'started' | 'smooth' | 'close' | 'objection' | 'mystery' | 'mixed';

/** Where talks stand, and the biggest thing in the way (if any). */
export function talkStatus(state: GameState, deal: Deal, date: GameDate = state.date): { status: TalkStatus; label: string; factor?: TalkFactor } {
  const factors = talkFactors(state, deal);
  const chance = oddsFrom(factors);
  const from = deal.signOff?.date ?? deal.openedOn;
  const worst = [...factors].filter((f) => f.value <= OBJECTION).sort((a, b) => a.value - b.value)[0];
  if (date - from < 2) return { status: 'started', label: 'Talks started' };
  if (deal.resolvesOn !== undefined && deal.resolvesOn - date <= 2 && chance >= 0.7) return { status: 'close', label: 'Close to a deal' };
  if (worst && !worst.known) return { status: 'mystery', label: 'Something is holding him back', factor: worst };
  if (worst) return { status: 'objection', label: STALL[worst.key] ?? worst.label, factor: worst };
  if (chance >= 0.6) return { status: 'smooth', label: 'Going smoothly' };
  return { status: 'mixed', label: 'Talks going on' };
}

const STALL: Partial<Record<TalkFactorKey, string>> = {
  pay: 'Stalling over salary',
  step: 'Doubts the step down',
  rapport: 'Unsure about you',
  loyal: 'Attached to his club',
  settled: 'Only just settled',
  mercenary: 'Wants more money',
  minutes: 'Worried about game time',
  seller: 'Club dragging its feet',
};

// ── Stepping in ─────────────────────────────────────────────────────────

export type MoveKey = 'raise' | 'project' | 'time' | 'promise' | 'walk';

export interface MoveOption {
  key: MoveKey;
  label: string;
  /** What it does and what it costs, for the button. */
  effect: string;
  ok: boolean;
  reason?: string;
}

/** The moves open to you on a deal in talks: one per objection, each once. */
export function moveOptions(state: GameState, deal: Deal): MoveOption[] {
  if (deal.stage !== 'negotiating') return [];
  const p = state.players[deal.playerId];
  const buyer = state.clubs[deal.clubId];
  if (!p || !buyer) return [];
  const factors = talkFactors(state, deal);
  const hurts = (k: TalkFactorKey) => factors.some((f) => f.key === k && f.value <= OBJECTION && f.known);
  const used = deal.moves ?? {};
  const out: MoveOption[] = [];
  if (hurts('pay') || hurts('mercenary')) {
    const ceiling = wageCeiling(state, p, buyer, deal.position);
    const room = canAfford(state, buyer, deal.fee, ceiling, deal.position);
    out.push({
      key: 'raise',
      label: 'Ask the club to go higher',
      effect: `Wage to ${formatUSD(ceiling)}/wk · −${RAISE_COST} with the coach`,
      ok: used.raise === undefined && ceiling > deal.wage && room.ok,
      reason: used.raise !== undefined ? 'You already asked.' : ceiling <= deal.wage ? "That's already as high as they'll go." : room.reason,
    });
  }
  if (hurts('step')) {
    const phone = (state.scout?.rapport[p.id] ?? 0) >= PHONE_RAPPORT;
    const info = meetingInfo(state, { kind: 'player', id: p.id });
    out.push({
      key: 'project',
      label: 'Sell him the project',
      effect: phone ? 'A phone call: he trusts you' : `Meet him (${formatUSD(info.cost)}, a day)`,
      ok: used.project === undefined && (phone || (info.allowed && info.inPlace)),
      reason: used.project !== undefined ? 'You already made the case.' : !info.allowed ? 'He won\'t meet a scout of your standing yet.' : info.city ? `Go to ${state.cities[info.city]!.name} to meet him.` : 'Go where he is to meet him.',
    });
  }
  if (hurts('minutes')) {
    out.push({
      key: 'promise',
      label: 'Ask the coach to promise minutes',
      effect: `−${PROMISE_COST} with the coach · if he then sits on the bench, the coach holds it against you`,
      ok: used.promise === undefined,
      reason: 'The coach already gave his word.',
    });
  }
  if (hurts('loyal') || hurts('settled') || hurts('seller') || factors.some((f) => f.value <= OBJECTION && !f.known)) {
    out.push({
      key: 'time',
      label: 'Give him time',
      effect: `Talks run ${TIME_DAYS} days longer · rivals get longer too`,
      ok: used.time === undefined,
      reason: 'You already gave him time.',
    });
  }
  out.push({ key: 'walk', label: 'Walk away', effect: 'End the talks now · no mark against you at the club', ok: true });
  return out;
}

/** Step into talks. A meeting for "sell him the project" is the caller's to arrange (it takes a day). Returns what happened. */
export function stepIn(state: GameState, deal: Deal, key: MoveKey): string {
  const opt = moveOptions(state, deal).find((o) => o.key === key);
  if (!opt) throw new ScoutingError("That doesn't help with what's holding him back.");
  if (!opt.ok) throw new ScoutingError(opt.reason ?? "You can't do that now.");
  const p = state.players[deal.playerId]!;
  const buyer = state.clubs[deal.clubId]!;
  const pn = `${p.firstName} ${p.lastName}`;
  const before = Math.round(oddsFrom(talkFactors(state, deal)) * 100);
  let text: string;
  switch (key) {
    case 'walk':
      deal.stage = 'collapsed';
      deal.reason = 'You walked away.';
      return 'You walked away from the talks.';
    case 'raise': {
      deal.wage = usd(Math.round(wageCeiling(state, p, buyer, deal.position)));
      const rel = state.scout!.relationships;
      rel[buyer.headCoachId] = clamp((rel[buyer.headCoachId] ?? 0) - RAISE_COST, 0, 100);
      text = `${buyer.name} went to ${formatUSD(deal.wage)}/wk at your asking`;
      break;
    }
    case 'project':
      text = `You sold ${pn} the project at ${buyer.name}`;
      break;
    case 'promise': {
      const rel = state.scout!.relationships;
      rel[buyer.headCoachId] = clamp((rel[buyer.headCoachId] ?? 0) - PROMISE_COST, 0, 100);
      text = `${buyer.name}'s coach promised ${pn} his minutes`;
      break;
    }
    case 'time':
      if (deal.resolvesOn !== undefined) deal.resolvesOn = addDays(deal.resolvesOn, TIME_DAYS);
      text = `You gave ${pn} time to think${deal.resolvesOn !== undefined ? `: he decides by ${formatDate(deal.resolvesOn)}` : ''}`;
      break;
  }
  (deal.moves ??= {})[key] = state.date;
  deal.chance = oddsFrom(talkFactors(state, deal));
  return `${text}: ${before}% → ${Math.round(deal.chance * 100)}%.`;
}
