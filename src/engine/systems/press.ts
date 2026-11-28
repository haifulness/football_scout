import { CAREER_START, addDays, makeDate, toParts, type GameDate } from '../core/calendar';
import type { ClubId, PlayerId } from '../core/ids';
import { Rng, clamp } from '../core/rng';
import type { AnswerKey, PressItem, PressKind, PressQuestion, PressState, QuestionKind } from '../model/press';
import type { RivalScout } from '../model/rival';
import type { GameState } from '../model/world-state';
import { bylines } from './newspaper';
import { addNews } from './season';
import { ScoutingError } from './scouting';
import { isUnlocked } from './unlocks';
import { SMEAR_CLEARED } from './nemesis';
import { squadNeeds } from './squad-needs';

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
  // You pointed at him in print: his next jab lands twice as hard.
  if (story.role === 'rival' && story.value < 0 && story.rivalId !== undefined && p.provoked === story.rivalId) {
    story = { ...story, value: story.value * 2 };
    p.provoked = undefined;
  }
  p.items = [{ id: p.nextId++, date, ...story }, ...p.items.filter((i) => date - i.date < KEEP_DAYS)].slice(0, KEEP_MAX);
  // Twice in a month from the same man and it's a feud.
  if (story.role === 'rival' && story.value < 0 && story.rivalId !== undefined && !p.feud) {
    const jabs = p.items.filter((i) => i.role === 'rival' && i.value < 0 && i.rivalId === story.rivalId && date - i.date < 30).length;
    if (jabs >= 2) startFeud(state, story.rivalId, story.speaker, date);
  }
  if (story.role !== 'you') maybeAsk(state, story, date);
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
  settleStake(state, a, date);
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

// ── Questions ───────────────────────────────────────────────────────────

/** At most one question a week, and this long to answer it. */
const QUESTION_GAP = 7;
const ANSWER_DAYS = 5;

const QUESTION_OF: Partial<Record<PressKind, QuestionKind>> = {
  'big-signing': 'signing',
  flop: 'flop',
  undercut: 'rival',
  rules: 'rival',
  'client-lost': 'setback',
  'season-lost': 'setback',
  smear: 'smear',
  feud: 'rival',
};

/** The answers to each kind of question, with what each does (shown on the button). */
export const ANSWERS: Record<QuestionKind, { key: AnswerKey; label: string; effect: string }[]> = {
  signing: [
    { key: 'talk-up', label: 'Talk him up', effect: '+3 press now; +3 more if he becomes a hit, −2 extra if he flops' },
    { key: 'credit', label: 'Credit the club', effect: '+1 press, +2 with the coach' },
    { key: 'none', label: 'No comment', effect: 'Nothing changes' },
  ],
  flop: [
    { key: 'back', label: 'Back him', effect: '−1 press now; +5 if he turns it round' },
    { key: 'admit', label: 'Admit it', effect: '+2 press, −1 reputation' },
    { key: 'blame', label: 'Blame the coach', effect: '+1 press, −8 with that coach' },
  ],
  rival: [
    { key: 'rise', label: 'Rise above it', effect: '+2 press' },
    { key: 'hit-back', label: 'Hit back', effect: '+1 press; he answers in the next issue' },
    { key: 'none', label: 'No comment', effect: 'Nothing changes' },
  ],
  smear: [
    { key: 'deny', label: 'Deny it', effect: '+2 press; the coach hears your side and the rumour costs you less' },
    { key: 'none', label: 'No comment', effect: 'Nothing changes' },
  ],
  setback: [
    { key: 'own', label: 'Own it', effect: '+2 press' },
    { key: 'point', label: 'Point at the rival', effect: '+1 press; his next jab at you counts double' },
    { key: 'none', label: 'No comment', effect: 'Nothing changes' },
  ],
};

function maybeAsk(state: GameState, story: Story, date: GameDate) {
  const kind = QUESTION_OF[story.kind];
  const p = state.scout!.press!;
  if (!kind || p.question || (p.lastAskedOn !== undefined && date - p.lastAskedOn < QUESTION_GAP)) return;
  const player = story.playerId ? state.players[story.playerId] : undefined;
  const pn = player ? `${player.firstName} ${player.lastName}` : 'him';
  const club = story.clubId ? state.clubs[story.clubId] : undefined;
  // A setback's rival is your nemesis; a jab's rival is whoever made it.
  const nem = nemesis(state);
  const rivalId = kind === 'setback' ? nem?.id : story.rivalId;
  const rivalName = kind === 'rival' ? story.speaker : kind === 'setback' ? (nem ? fullName(nem) : undefined) : undefined;
  if (kind === 'setback' && !rivalName) return; // no rival to point at, nothing to ask beyond "own it"
  const text = {
    signing: `${pn} to ${club?.name ?? 'his new club'}: how good is he going to be?`,
    flop: `${pn} hasn't worked out at ${club?.name ?? 'his club'}. What went wrong?`,
    rival: `${story.speaker} has been talking about you. Anything to say back?`,
    smear: `${story.speaker === reporter(state, date) ? 'Sources' : story.speaker} say your players don't last${club ? ` at ${club.name}` : ''}. True?`,
    setback: `${club ? `${club.name} have let you go` : 'A hard season'}. What happened?`,
  }[kind];
  p.question = {
    id: p.nextId++,
    kind,
    askedOn: date,
    expiresOn: addDays(date, ANSWER_DAYS),
    reporter: reporter(state, date),
    text,
    playerId: story.playerId,
    clubId: story.clubId,
    rivalId,
    rivalName,
  };
  p.lastAskedOn = date;
  addNews(state, {
    date,
    kind: 'career',
    forYou: true,
    link: 'career',
    title: `${p.question.reporter} wants a word`,
    body: `"${text}" Answer on the Career screen within ${ANSWER_DAYS} days, or it runs as "no comment".`,
    playerIds: story.playerId ? [story.playerId] : undefined,
    clubIds: story.clubId ? [story.clubId] : undefined,
  });
}

/** Daily: an unanswered question runs as "no comment". */
export function pressTick(state: GameState, date: GameDate) {
  const p = state.scout?.press;
  if (!p) return;
  if (p.question && date > p.question.expiresOn) p.question = undefined;
  if (!p.open) {
    p.question = undefined;
    p.feud = undefined;
    return;
  }
  // The season is over: so is the feud (the head-to-head on 1 July has already counted it).
  if (p.feud && date > p.feud.until) endFeud(state, date, false);
  if (toParts(date).weekday !== 1 || state.careerOver) return;
  if (p.feud) feudJab(state, date);
  leakTick(state, date);
}

const YOUR_LINES: Record<Exclude<AnswerKey, 'none'>, (q: PressQuestion, pn: string) => string> = {
  'talk-up': (_q, pn) => `Mark my words: ${pn} will be one of the best signings of the season.`,
  credit: (q) => `The club did the hard work. ${q.clubId ? 'They knew exactly what they needed.' : ''}`.trim(),
  back: (_q, pn) => `Give ${pn} time. I've seen what he can do, and so will everyone else.`,
  admit: (_q, pn) => `I got ${pn} wrong. It happens. I'll learn from it.`,
  blame: (_q, pn) => `${pn} was the right player. He hasn't been used properly.`,
  rise: () => `I'd rather talk about my players than about other scouts.`,
  'hit-back': (q) => `${q.rivalName ?? 'He'} should spend less time on me and more time watching football.`,
  deny: (q) => `It's not true, and ${q.clubId ? 'the people at the club know it' : 'anyone who checks will see it'}. Look at the record.`,
  own: () => `That one's on me. I'll do better.`,
  point: (q) => `Ask ${q.rivalName ?? 'my rivals'} how he wins his clients. Then ask me again.`,
};

/** Your answer to the reporter's question. */
export function answerPress(state: GameState, answer: AnswerKey) {
  const scout = state.scout;
  const p = scout?.press;
  const q = p?.question;
  if (!scout || !p || !q) throw new ScoutingError('Nobody is waiting for a comment.');
  if (!ANSWERS[q.kind].some((a) => a.key === answer)) throw new ScoutingError("That isn't an answer to this question.");
  p.question = undefined;
  if (answer === 'none') return;
  const player = q.playerId ? state.players[q.playerId] : undefined;
  const pn = player ? `${player.firstName} ${player.lastName}` : 'him';
  const club = q.clubId ? state.clubs[q.clubId] : undefined;
  const placement = q.playerId ? state.placements.find((pl) => pl.playerId === q.playerId && pl.clubId === q.clubId && !pl.endedOn) : undefined;
  const coachRel = (d: number) => {
    if (!club) return;
    const rel = scout.relationships;
    rel[club.headCoachId] = clamp((rel[club.headCoachId] ?? 0) + d, 0, 100);
  };
  const value = { 'talk-up': 3, credit: 1, back: -1, admit: 2, blame: 1, rise: 2, 'hit-back': 1, own: 2, point: 1, deny: 2 }[answer];
  switch (answer) {
    case 'talk-up':
      if (placement) placement.pressStake = 'talked-up';
      break;
    case 'back':
      if (placement) placement.pressStake = 'backed';
      break;
    case 'credit':
      coachRel(2);
      break;
    case 'blame':
      coachRel(-8);
      break;
    case 'admit':
      scout.reputation = clamp(scout.reputation - 1, 0, 100);
      break;
    case 'point':
      p.provoked = q.rivalId;
      break;
    case 'deny': {
      // The coach reads it too: as good as setting the record straight over coffee.
      const sm = q.clubId ? scout.smears?.[q.clubId] : undefined;
      if (sm && !sm.cleared) {
        sm.cleared = true;
        sm.amount = SMEAR_CLEARED;
      }
      break;
    }
  }
  record(state, { kind: KIND_OF[q.kind], speaker: scout.name, role: 'you', quote: YOUR_LINES[answer](q, pn), value, playerId: q.playerId, clubId: q.clubId, rivalId: q.rivalId });
  if (answer === 'hit-back') {
    if (q.rivalId !== undefined && q.rivalName) startFeud(state, q.rivalId, q.rivalName, state.date);
    p.hitBacks = [...(p.hitBacks ?? []), { rivalId: q.rivalId, name: q.rivalName ?? 'a rival', date: state.date }].slice(-10);
    const rng = rngFor(state, `reply:${q.id}`, state.date);
    record(state, {
      kind: 'rules',
      speaker: q.rivalName ?? 'A rival',
      role: q.rivalId !== undefined ? 'rival' : 'agency',
      rivalId: q.rivalId,
      quote: rng.pick([`I hear ${scout.name} has opinions. Funny, the clubs don't ask for them.`, `Touched a nerve, did I? Good.`, `${scout.name} talks a good game. I'll let my signings talk.`]),
      value: -1,
    });
  }
}

const KIND_OF: Record<QuestionKind, PressKind> = { signing: 'big-signing', flop: 'flop', rival: 'rules', setback: 'client-lost', smear: 'smear' };

/** Settle what you told the press about a player, now that his verdict is in. */
function settleStake(state: GameState, a: { playerId: PlayerId; playerName: string; clubId: ClubId; verdict: 'hit' | 'flop' }, date: GameDate) {
  const pl = state.placements.find((x) => x.playerId === a.playerId && x.clubId === a.clubId && !x.endedOn && x.pressStake);
  if (!pl) return;
  const stake = pl.pressStake;
  pl.pressStake = undefined;
  const speaker = pundit(state, date);
  if (stake === 'talked-up')
    record(
      state,
      a.verdict === 'hit'
        ? { kind: 'hit', speaker, role: 'pundit', quote: `Credit to the scout who said ${a.playerName} would be special. He was right.`, value: 3, playerId: a.playerId, clubId: a.clubId }
        : { kind: 'flop', speaker, role: 'pundit', quote: `Remember who called ${a.playerName} one of the signings of the season? We do.`, value: -2, playerId: a.playerId, clubId: a.clubId },
      date,
    );
  else if (stake === 'backed' && a.verdict === 'hit')
    record(state, { kind: 'hit', speaker, role: 'pundit', quote: `${a.playerName} has turned it round, and his scout never stopped backing him.`, value: 5, playerId: a.playerId, clubId: a.clubId }, date);
}

// ── Feuds ───────────────────────────────────────────────────────────────

/** The rival you're feuding with, if any. */
export const feudWith = (state: GameState): number | undefined => (pressOpen(state) ? state.scout!.press!.feud?.rivalId : undefined);

function startFeud(state: GameState, rivalId: number, name: string, date: GameDate) {
  const p = state.scout!.press!;
  if (p.feud) return;
  // Until the season ends, but never just a few days: a feud started in late spring runs through the next season.
  const { year, month } = toParts(date);
  let until = makeDate(month >= 7 ? year + 1 : year, 7, 1);
  if (until - date < 60) until = makeDate(toParts(until).year + 1, 7, 1);
  p.feud = { rivalId, name, since: date, until };
  const nem = state.scout!.nemesis?.rivalId === rivalId;
  addNews(state, {
    date,
    kind: 'career',
    forYou: true,
    link: 'career',
    title: `A war of words with ${name}`,
    body: `It's personal now, and the paper loves it. ${name} will have something to say about you every week until the season ends${nem ? ', his rumours will come more often, and this season\'s head-to-head counts double' : ''}. You can make peace from the Career screen (−2 press).`,
  });
}

function endFeud(state: GameState, date: GameDate, peace: boolean) {
  const p = state.scout!.press!;
  const f = p.feud;
  if (!f) return;
  p.feud = undefined;
  if (peace)
    record(state, { kind: 'peace', speaker: state.scout!.name, role: 'you', quote: `${f.name} and I have more in common than we let on. Enough.`, value: -2, rivalId: f.rivalId }, date);
  addNews(state, {
    date,
    kind: 'career',
    link: 'career',
    title: peace ? `You make peace with ${f.name}` : `The feud with ${f.name} runs its course`,
    body: peace ? 'A handshake, a line in the paper, and the jabs stop. Some readers think you blinked (−2 press).' : 'A new season, and the paper has moved on.',
  });
}

/** Call it off: the jabs stop, and some readers think you blinked. */
export function makePeace(state: GameState) {
  if (!state.scout?.press?.feud) throw new ScoutingError("You're not feuding with anyone.");
  endFeud(state, state.date, true);
}

function feudJab(state: GameState, date: GameDate) {
  const f = state.scout!.press!.feud!;
  const rng = rngFor(state, `feud:${f.rivalId}`, date);
  if (!rng.chance(0.6)) return; // not every week
  record(
    state,
    {
      kind: 'feud',
      speaker: f.name,
      role: 'rival',
      rivalId: f.rivalId,
      quote: rng.pick([
        `${state.scout!.name}? I've seen better judges of a player at a pub quiz.`,
        `Ask ${state.scout!.name}'s clients how happy they are. Go on, ask them.`,
        `Some scouts find players. Some find microphones.`,
        `I'll take my record over ${state.scout!.name}'s any day.`,
      ]),
      value: -1,
    },
    date,
  );
}

// ── Leaks ───────────────────────────────────────────────────────────────

/** A deal in talks leaking, per week, before its size adds to it. */
const LEAK_BASE = 0.08;
/** A leak puts this on the asking price. */
const LEAK_PREMIUM = 1.05;

/** Mondays: word of one of your deals in talks may reach the paper, and a rival may come for the player. */
function leakTick(state: GameState, date: GameDate) {
  const rng = rngFor(state, 'leak', date);
  const open = state.deals.filter((d) => d.stage === 'negotiating' && !d.leaked);
  for (const d of rng.shuffle(open)) {
    if (!rng.chance(LEAK_BASE + Math.min(0.08, (d.fee / 10_000_000) * 0.08))) continue;
    const p = state.players[d.playerId];
    const buyer = state.clubs[d.clubId];
    if (!p || !buyer) continue;
    d.leaked = true;
    const pn = `${p.firstName} ${p.lastName}`;
    if (d.sellingClubId) d.fee = Math.round(d.fee * LEAK_PREMIUM) as typeof d.fee;
    record(
      state,
      {
        kind: 'leak',
        speaker: reporter(state, date),
        role: 'reporter',
        quote: `Exclusive: ${pn} is in talks with ${buyer.name}, and it's ${state.scout!.name} doing the deal.`,
        value: 0,
        playerId: p.id,
        clubId: buyer.id,
      },
      date,
    );
    // A rival with a client who needs the position reads it too.
    const needs = (id: ClubId) => {
      const c = state.clubs[id];
      return !!c && id !== buyer.id && squadNeeds(c.formation, c.squad.map((x) => state.players[x]!)).some((n) => n.position === d.position && n.severity >= 0.3);
    };
    let rival: RivalScout | undefined;
    let client: ClubId | undefined;
    for (const r of state.rivals) {
      if (r.pursuit || r.employment.mode !== 'freelance') continue;
      client = r.employment.clients.find(needs);
      if (client) {
        rival = r;
        break;
      }
    }
    if (rival && client) rival.pursuit = { playerId: p.id, clubId: client, startedOn: date, progress: 0.6, rumoured: true };
    addNews(state, {
      date,
      kind: 'career',
      forYou: true,
      link: 'rivals',
      title: `Your talks for ${pn} are in the paper`,
      body: `Someone talked. ${d.sellingClubId ? `${state.clubs[d.sellingClubId]?.name ?? 'His club'} read it too and now ask ${Math.round((LEAK_PREMIUM - 1) * 100)}% more. ` : ''}${rival && client ? `${fullName(rival)} has read it as well, and is pitching ${pn} to ${state.clubs[client]!.name}.` : 'No rival has moved on him, yet.'}`,
      playerIds: [p.id],
      clubIds: [buyer.id],
    });
    return; // one leak a week is plenty
  }
}

// ── Printed rumours ─────────────────────────────────────────────────────

/** A rival's rumour about you reaches the paper: now you can deny it in print. */
export function pressOnSmear(state: GameState, r: RivalScout, clubId: ClubId, date: GameDate) {
  if (!pressOpen(state)) return;
  const club = state.clubs[clubId]!;
  record(
    state,
    {
      kind: 'smear',
      speaker: reporter(state, date),
      role: 'reporter',
      quote: `Sources close to ${fullName(r)} say the players ${state.scout!.name} brought to ${club.name} don't last. The club is said to be listening.`,
      value: -2,
      clubId,
      rivalId: r.id,
    },
    date,
  );
}

// ── Gossip ──────────────────────────────────────────────────────────────

/** A line or two about your week, from what you did. Flavour only. */
export function gossip(state: GameState): string[] {
  if (!pressOpen(state)) return [];
  const sc = state.scout!;
  const out: string[] = [];
  const week = (d: GameDate | undefined) => d !== undefined && state.date - d < 7;
  for (const club of Object.values(state.clubs)) {
    const pres = club.presidentId ? state.presidents?.[club.presidentId] : undefined;
    if (pres && week(sc.lastMet[pres.id])) {
      out.push(`Spotted: ${sc.name} at dinner with ${pres.firstName} ${pres.lastName}, president of ${club.name}. Business, or pleasure?`);
      break;
    }
  }
  const city = state.cities[sc.location];
  if (city && city.countryId !== sc.homeCountry) out.push(`Our correspondent in ${city.name} reports ${sc.name} in the stands again. Something brewing in ${state.countries[city.countryId]!.name}?`);
  const last = Math.max(-Infinity, ...state.deals.filter((d) => d.stage === 'completed').map((d) => d.completedOn ?? -Infinity));
  const started = sc.startedOn ?? CAREER_START;
  if (state.date - started > 45 && state.date - last > 45) out.push(`Quiet times for ${sc.name}: no signings in six weeks. A holiday, or a plan?`);
  return out.slice(0, 2);
}

/** One of your signings can't settle, and the paper has noticed. */
export function pressOnUnsettled(state: GameState, a: { playerId: PlayerId; playerName: string; clubId: ClubId }, date: GameDate) {
  if (!pressOpen(state)) return;
  const club = state.clubs[a.clubId]!;
  record(
    state,
    { kind: 'unsettled', speaker: reporter(state, date), role: 'reporter', quote: `${a.playerName} is struggling at ${club.name}, and the man who brought him there must be worried.`, value: -2, playerId: a.playerId, clubId: a.clubId },
    date,
  );
}
