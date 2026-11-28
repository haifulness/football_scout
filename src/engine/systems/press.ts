import { CAREER_START, type GameDate } from '../core/calendar';
import type { ClubId, PlayerId } from '../core/ids';
import { Rng, clamp } from '../core/rng';
import type { PressItem, PressKind, PressState } from '../model/press';
import type { RivalScout } from '../model/rival';
import type { GameState } from '../model/world-state';
import { bylines } from './newspaper';
import { addNews } from './season';
import { ScoutingError } from './scouting';
import { isUnlocked } from './unlocks';

/**
 * The press. Once you open your door to them, the paper writes about you: rivals congratulate you, doubt you, and
 * call you out for undercutting or for taking what was theirs; the pundit praises your hits and tears into your
 * flops; reporters notice when a client walks. Every story comes from something that happened.
 *
 * Press standing is the sum of what's been said, each story fading by half every two months, so the number and its
 * reasons can't disagree. Warm press brings work your way; hostile press makes rumours stick.
 */

/** A story's weight halves over this many days. */
const HALF_LIFE = 60;
/** Stories older than this are forgotten. */
const KEEP_DAYS = 365;
const KEEP_MAX = 40;
export const STANDING_LIMIT = 50;
/** Press at or above this is warm (more work comes to you); at or below the negative, cool (rumours stick more). */
export const WARM = 8;
/** A signing this big (or for a top-flight club) gets written about. */
const BIG_FEE = 1_000_000;
/** A fee under this share of his value is "breaking the price". */
const UNDERCUT = 0.75;

export type PressLabel = 'hostile' | 'cool' | 'neutral' | 'warm' | 'darling';

export const pressOpen = (state: GameState): boolean => !!state.scout?.press?.open && !state.careerOver;

const weight = (item: PressItem, date: GameDate) => item.value * 0.5 ** ((date - item.date) / HALF_LIFE);

/** Your press standing now, −50 to +50. Zero while you keep quiet. */
export function pressStanding(state: GameState, date: GameDate = state.date): number {
  const p = state.scout?.press;
  if (!p?.open) return 0;
  return clamp(p.items.reduce((s, i) => s + weight(i, date), 0), -STANDING_LIMIT, STANDING_LIMIT);
}

export function pressLabel(standing: number): PressLabel {
  return standing <= -25 ? 'hostile' : standing <= -WARM ? 'cool' : standing < WARM ? 'neutral' : standing < 25 ? 'warm' : 'darling';
}

/** The stories still moving your standing, biggest first. */
export function pressReasons(state: GameState): { item: PressItem; value: number }[] {
  const p = state.scout?.press;
  if (!p?.open) return [];
  return p.items
    .map((item) => ({ item, value: weight(item, state.date) }))
    .filter((x) => Math.abs(x.value) >= 0.5)
    .sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
}

/** Warm press: clubs come to you more often (a multiplier on the chance of offers and consultations). */
export const pressBoost = (state: GameState): number => (pressStanding(state) >= WARM ? 1.15 : 1);

/** Cool press: a rival's rumour about you is believed more readily. */
export const rumourSticks = (state: GameState): number => (pressStanding(state) <= -WARM ? 0.6 : 0.45);

// ── Opening up ──────────────────────────────────────────────────────────

export function pressSwitchCheck(state: GameState, open: boolean): { ok: boolean; reason?: string } {
  const scout = state.scout;
  if (!scout) return { ok: false, reason: 'Set up your scout first.' };
  if (!isUnlocked(state, 'press')) return { ok: false, reason: "The press don't know your name yet." };
  const p = scout.press;
  if (open) return p?.open ? { ok: false, reason: 'Your door is already open.' } : { ok: true };
  if (!p?.open) return { ok: false, reason: "You're already keeping quiet." };
  if (p.quietSeason === state.season.year) return { ok: false, reason: 'You went quiet once this season already: the press remember. Wait for next season.' };
  return { ok: true };
}

export function setPressOpen(state: GameState, open: boolean) {
  const check = pressSwitchCheck(state, open);
  if (!check.ok) throw new ScoutingError(check.reason!);
  const scout = state.scout!;
  const p: PressState = (scout.press ??= { open: false, items: [], nextId: 1 });
  p.open = open;
  if (open) p.since = state.date;
  else {
    p.quietSeason = state.season.year;
    // What was said stays said, but it stops counting while you keep your head down.
    p.items = [];
  }
  addNews(state, {
    date: state.date,
    kind: 'career',
    link: 'career',
    title: open ? 'You open your door to the press' : 'You go quiet',
    body: open
      ? 'Reporters will call after your big moments, and your rivals now have a stage. Warm press brings clubs to you; hostile press makes rumours stick.'
      : 'No more interviews. The stories stop, the rumours lose their audience, and the boost from good press goes with them. You can open up again whenever you like.',
  });
}

// ── Who says what ───────────────────────────────────────────────────────

const issueOf = (state: GameState, date: GameDate) => Math.floor((date - (state.scout?.startedOn ?? CAREER_START)) / 7) + 1;
const pundit = (state: GameState, date: GameDate) => bylines(issueOf(state, date)).pundit;
const reporter = (state: GameState, date: GameDate) => bylines(issueOf(state, date)).transfers;
const fullName = (r: RivalScout) => `${r.firstName} ${r.lastName}`;

const nemesis = (state: GameState): RivalScout | undefined => {
  const id = state.scout?.nemesis?.rivalId;
  return id === undefined ? undefined : state.rivals.find((r) => r.id === id);
};

/** A scout from home who has no quarrel with you: the one who'd say "credit where it's due". */
function colleague(state: GameState, rng: Rng): RivalScout | undefined {
  const home = state.scout!.homeCountry;
  const nem = state.scout!.nemesis?.rivalId;
  const pool = state.rivals.filter((r) => r.nationality === home && r.id !== nem).sort((a, b) => b.reputation - a.reputation).slice(0, 6);
  return pool.length ? rng.pick(pool) : undefined;
}

interface Story {
  kind: PressKind;
  speaker: string;
  role: PressItem['role'];
  quote: string;
  value: number;
  playerId?: PlayerId;
  clubId?: ClubId;
  rivalId?: number;
}

function record(state: GameState, story: Story, date: GameDate = state.date) {
  if (!pressOpen(state)) return;
  const p = state.scout!.press!;
  p.items = [{ id: p.nextId++, date, ...story }, ...p.items.filter((i) => date - i.date < KEEP_DAYS)].slice(0, KEEP_MAX);
}

const rngFor = (state: GameState, key: string, date: GameDate) => Rng.derive(state.seed, `press:${key}:${date}`);

/** Your signing went through: a big one gets talked about, and a cheap one gets called undercutting. */
export function pressOnSigning(state: GameState, a: { playerId: PlayerId; playerName: string; clubId: ClubId; fee: number; value: number }, date: GameDate) {
  if (!pressOpen(state)) return;
  const club = state.clubs[a.clubId]!;
  const rng = rngFor(state, `sign:${a.playerId}`, date);
  if (a.fee > 0 && a.fee < a.value * UNDERCUT) {
    const agency = state.rivalAgencies?.length ? rng.pick(state.rivalAgencies) : undefined;
    const nem = nemesis(state);
    const who = agency ? { speaker: agency.name, role: 'agency' as const } : nem ? { speaker: fullName(nem), role: 'rival' as const, rivalId: nem.id } : undefined;
    if (who) {
      record(state, {
        kind: 'undercut',
        ...who,
        quote: rng.pick([
          `${a.playerName} to ${club.name} at that price? He's breaking the market for all of us.`,
          `Selling a player like ${a.playerName} that cheap isn't scouting, it's a clearance sale. Every club will expect the same now.`,
          `There's a going rate. Some of us respect it.`,
        ]),
        value: -2,
        playerId: a.playerId,
        clubId: a.clubId,
      }, date);
      // The club that got a bargain thinks the better of you for it.
      const coach = club.headCoachId;
      const rel = state.scout!.relationships;
      rel[coach] = clamp((rel[coach] ?? 0) + 1, 0, 100);
    }
  }
  if (a.fee >= BIG_FEE || club.tier === 1) {
    const nem = nemesis(state);
    if (nem && rng.chance(0.5)) {
      record(state, {
        kind: 'big-signing',
        speaker: fullName(nem),
        role: 'rival',
        rivalId: nem.id,
        quote: rng.pick([`Good luck to ${a.playerName}. Let's see if he lasts the season.`, `A big name for a big fee. We'll talk again in six months.`, `Anyone can sell a player. Making it work is the hard part.`]),
        value: 1,
        playerId: a.playerId,
        clubId: a.clubId,
      }, date);
    } else {
      const c = colleague(state, rng);
      if (c)
        record(state, {
          kind: 'big-signing',
          speaker: fullName(c),
          role: 'rival',
          rivalId: c.id,
          quote: rng.pick([`Credit where it's due: ${a.playerName} to ${club.name} is a proper piece of work.`, `I looked at ${a.playerName} too. Didn't think he was ready. Fair play.`, `That's a scout having a good year.`]),
          value: 2,
          playerId: a.playerId,
          clubId: a.clubId,
        }, date);
    }
  }
}

/** A player you placed came good, or didn't. */
export function pressOnVerdict(state: GameState, a: { playerId: PlayerId; playerName: string; clubId: ClubId; verdict: 'hit' | 'flop' }, date: GameDate) {
  if (!pressOpen(state)) return;
  const club = state.clubs[a.clubId]!;
  const rng = rngFor(state, `verdict:${a.playerId}`, date);
  if (a.verdict === 'hit') {
    record(state, {
      kind: 'hit',
      speaker: pundit(state, date),
      role: 'pundit',
      quote: rng.pick([`${a.playerName} has been a revelation at ${club.name}. Whoever found him has an eye.`, `Nobody was talking about ${a.playerName} a year ago. That's scouting.`]),
      value: 4,
      playerId: a.playerId,
      clubId: a.clubId,
    }, date);
    return;
  }
  const nem = nemesis(state);
  const byRival = nem && rng.chance(0.4);
  record(state, {
    kind: 'flop',
    speaker: byRival ? fullName(nem!) : pundit(state, date),
    role: byRival ? 'rival' : 'pundit',
    rivalId: byRival ? nem!.id : undefined,
    quote: byRival
      ? rng.pick([`I could have told ${club.name} about ${a.playerName}. Nobody asked me.`, `${a.playerName}? Some of us watch players more than once.`])
      : rng.pick([`Where was the scouting on ${a.playerName}? ${club.name} paid for a player and got a passenger.`, `${a.playerName} hasn't worked at ${club.name}, and someone recommended him.`]),
    value: -4,
    playerId: a.playerId,
    clubId: a.clubId,
  }, date);
}

/** You signed a player a rival was chasing for one of his clubs: he says what he thinks of that. */
export function pressOnTakenChase(state: GameState, r: RivalScout, a: { playerId: PlayerId; playerName: string; clubId: ClubId }, date: GameDate) {
  if (!pressOpen(state)) return;
  const rng = rngFor(state, `rules:${r.id}:${a.playerId}`, date);
  record(state, {
    kind: 'rules',
    speaker: fullName(r),
    role: 'rival',
    rivalId: r.id,
    quote: rng.pick([`I'd been on ${a.playerName} for months. There are things you don't do on this circuit.`, `We all know who was talking to ${a.playerName} first. Some people don't care about that.`, `Fine. Next time I won't be so polite either.`]),
    value: -2,
    playerId: a.playerId,
    clubId: a.clubId,
  }, date);
}

/** A client let you go. */
export function pressOnClientLost(state: GameState, clubId: ClubId, date: GameDate) {
  if (!pressOpen(state)) return;
  const club = state.clubs[clubId]!;
  const rng = rngFor(state, `client:${clubId}`, date);
  record(state, {
    kind: 'client-lost',
    speaker: reporter(state, date),
    role: 'reporter',
    quote: rng.pick([`${club.name} have quietly ended their arrangement with their scout. Another client walks.`, `Sources at ${club.name} say they expected more from their scouting.`]),
    value: -3,
    clubId,
  }, date);
}

/** The season's head-to-head with your nemesis is settled. */
export function pressOnSeason(state: GameState, r: RivalScout, won: boolean, date: GameDate) {
  if (!pressOpen(state)) return;
  const rng = rngFor(state, `season:${r.id}`, date);
  record(state, {
    kind: won ? 'season-won' : 'season-lost',
    speaker: pundit(state, date),
    role: 'pundit',
    rivalId: r.id,
    quote: won
      ? rng.pick([`On the circuit this season, nobody touched them. ${fullName(r)} will want a word with himself.`, `A season to remember: they left ${fullName(r)} in the dust.`])
      : rng.pick([`${fullName(r)} had the better of it this season, and everyone noticed.`, `Second best to ${fullName(r)} this year. The gap is real.`]),
    value: won ? 3 : -2,
  }, date);
}
