import { addDays, toParts, type GameDate } from '../core/calendar';
import type { ClubId, LeagueId } from '../core/ids';
import { Rng } from '../core/rng';
import type { Club } from '../model/club';
import type { Player } from '../model/player';
import type { PlayerUnrest, UnrestKind, UnrestStory } from '../model/unrest';
import type { GameState } from '../model/world-state';
import { hasTrait, revealTrait } from './character';
import { pressure } from './coaching';
import { contractYearsLeft } from './development';
import { moodOf } from './placement-stories';
import { pressOnUnsettled } from './press';
import { ovrAt } from './ratings';
import { leagueTable } from './season';
import { isSettling } from './settling';
import { positionalAverage } from './squad-needs';

/**
 * The dressing room. Each week the paper reports trouble among clubs, coaches and players: a regular frozen out, a
 * row at training, a new coach clearing out the old favourites, a board doubting its coach, a signing who can't
 * settle, a player's camp angling for a better deal. Most of it is true, and a true story is a lead: for eight weeks
 * the player is cheaper and readier to move (for AI clubs too). About a third is idle talk with nothing behind it.
 * Knowing the player well, or the club's coach, tells you which is which.
 */

/** How long a true story keeps him cheaper and keener to go. */
export const UNREST_DAYS = 56;
/** His fee while he's unhappy. */
export const UNREST_FEE = 0.85;
/** What it adds to his willingness to move (on the same scale as the deal odds). */
export const UNREST_KEEN = 0.6;
const MERCENARY_KEEN = 0.5;
/** A regular is frozen out under this share of his club's league games, once this many have been played. */
const FROZEN_SHARE = 0.3;
const MIN_GAMES = 8;
const NEW_BROOM_DAYS = 60;
const KEEP_STORIES = 40;

/** He's unhappy at his club right now (a true story): cheaper, and readier to move. */
export function unrestOf(p: Player, date: GameDate): PlayerUnrest | undefined {
  return p.unrest && p.unrest.until > date ? p.unrest : undefined;
}

/** What his unhappiness adds to his willingness to move. */
export function unrestKeenness(p: Player, date: GameDate): number {
  const u = unrestOf(p, date);
  return !u ? 0 : u.kind === 'mercenary' ? MERCENARY_KEEN : UNREST_KEEN;
}

/** The fee factor for an unhappy player (a mercenary isn't cheaper: he wants a raise, not out). */
export function unrestFeeFactor(p: Player, date: GameDate): number {
  const u = unrestOf(p, date);
  return u && u.kind !== 'mercenary' ? UNREST_FEE : 1;
}

/** Whether you can tell if a story is true: you know him well, or you know the club's coach. */
export function yourRead(state: GameState, story: UnrestStory): 'true' | 'false' | undefined {
  const sc = state.scout;
  if (!sc) return undefined;
  const club = state.clubs[story.clubId];
  const knowsPlayer = story.playerId !== undefined && (state.knowledge[story.playerId]?.level ?? 0) >= 50;
  const knowsCoach = !!club && (sc.relationships[club.headCoachId] ?? 0) >= 30;
  if (!knowsPlayer && !knowsCoach) return undefined;
  return story.real ? 'true' : 'false';
}

/** The leagues the column covers: your home country's, and your clubs'. */
function coveredLeagues(state: GameState): Set<LeagueId> {
  const sc = state.scout!;
  const out = new Set<LeagueId>(state.countries[sc.homeCountry]!.leagueIds);
  const e = sc.employment;
  for (const id of e.mode === 'freelance' ? e.clients : [e.clubId]) {
    const c = state.clubs[id];
    if (c) out.add(c.leagueId);
  }
  return out;
}

function gamesPlayed(state: GameState, leagueId: LeagueId): Map<ClubId, number> {
  const m = new Map<ClubId, number>();
  for (const f of state.fixtures[leagueId] ?? []) {
    if (!f.result) continue;
    m.set(f.homeId, (m.get(f.homeId) ?? 0) + 1);
    m.set(f.awayId, (m.get(f.awayId) ?? 0) + 1);
  }
  return m;
}

function tell(state: GameState, story: UnrestStory, p?: Player) {
  state.unrest = [story, ...(state.unrest ?? [])].slice(0, KEEP_STORIES);
  if (p && story.real && story.kind !== 'board' && story.kind !== 'unsettled') p.unrest = { kind: story.kind, until: addDays(story.date, UNREST_DAYS) };
}

/** Mondays: this week's stories. */
export function unrestTick(state: GameState, date: GameDate) {
  const sc = state.scout;
  if (!sc || state.careerOver || toParts(date).weekday !== 1) return;
  const rng = Rng.derive(state.seed, `unrest:${date}`);
  const recent = new Set((state.unrest ?? []).filter((s) => date - s.date < UNREST_DAYS).map((s) => s.playerId ?? s.clubId));
  const real: { story: UnrestStory; p?: Player }[] = [];

  for (const leagueId of coveredLeagues(state)) {
    const league = state.leagues[leagueId];
    if (!league) continue;
    const games = gamesPlayed(state, leagueId);
    const table = leagueTable(state, leagueId);
    for (const clubId of league.clubIds) {
      const club = state.clubs[clubId]!;
      const played = games.get(clubId) ?? 0;
      // A board losing faith in its coach.
      if (played >= MIN_GAMES && !recent.has(clubId) && table.length && pressure(state, clubId, table).pressure >= 0.35)
        real.push({ story: { date, kind: 'board', clubId, real: true } });
      if (played < MIN_GAMES) continue;
      const squad = club.squad.map((id) => state.players[id]!);
      const coach = state.officials[club.headCoachId];
      const newCoach = coach?.appointedOn !== undefined && date - coach.appointedOn < NEW_BROOM_DAYS;
      for (const p of squad) {
        if (recent.has(p.id) || unrestOf(p, date) || (p.injury && p.injury.until > date)) continue;
        if (p.joinedOn !== undefined && date - p.joinedOn < 180) continue; // a new man isn't frozen out yet
        // A mercenary with a year left wants a better deal.
        if (hasTrait(p, 'mercenary') && contractYearsLeft(p, date) <= 1 && rng.chance(0.15)) {
          real.push({ story: { date, kind: 'mercenary', clubId, playerId: p.id, real: true }, p });
          continue;
        }
        const avg = positionalAverage(squad, p.naturalPosition).average;
        if (ovrAt(p, p.naturalPosition) < avg || p.stats.apps / played >= FROZEN_SHARE) continue;
        const kind: UnrestKind = hasTrait(p, 'hothead') ? 'bust-up' : newCoach && (coach!.appointedOn ?? 0) > (p.joinedOn ?? -Infinity) ? 'new-broom' : 'frozen';
        real.push({ story: { date, kind, clubId, playerId: p.id, real: true }, p });
      }
    }
  }

  // Your own signings who can't settle.
  for (const pl of state.placements) {
    const p = state.players[pl.playerId];
    if (!p || p.clubId !== pl.clubId || pl.endedOn || recent.has(p.id)) continue;
    const unhappy = pl.morale !== undefined && moodOf(pl.morale) !== 'happy';
    const slow = isSettling(p, date) && date - pl.signedOn >= 90;
    if (unhappy || slow) real.push({ story: { date, kind: 'unsettled', clubId: pl.clubId, playerId: p.id, real: true }, p });
  }

  // 1–3 true stories, your clubs' and your players' first, and one idle one for every two.
  const mine = new Set(sc.employment.mode === 'freelance' ? sc.employment.clients : [sc.employment.clubId]);
  const picked = rng
    .shuffle(real)
    .sort((a, b) => Number(b.story.kind === 'unsettled') - Number(a.story.kind === 'unsettled') || Number(mine.has(b.story.clubId)) - Number(mine.has(a.story.clubId)))
    .slice(0, rng.int(1, 3));
  for (const { story, p } of picked) {
    tell(state, story, p);
    if (p && story.kind === 'bust-up') revealTrait(state, p, 1, 'bust-up', ['hothead']);
    if (p && story.kind === 'unsettled') pressOnUnsettled(state, { playerId: p.id, playerName: `${p.firstName} ${p.lastName}`, clubId: story.clubId }, date);
  }
  const idle = Math.max(1, Math.round(picked.length / 2));
  const covered = coveredLeagues(state);
  const home = Object.values(state.clubs).filter((c) => covered.has(c.leagueId));
  for (let i = 0; i < idle && home.length; i++) {
    const club: Club = rng.pick(home);
    const p = state.players[rng.pick(club.squad)];
    if (!p || recent.has(p.id)) continue;
    tell(state, { date, kind: rng.pick(['frozen', 'mercenary'] as const), clubId: club.id, playerId: p.id, real: false });
  }
}

/** This week's column. */
export function dressingRoom(state: GameState): UnrestStory[] {
  return (state.unrest ?? []).filter((s) => state.date - s.date < 7);
}

/** The headline and what it would mean for you, if true. */
export function storyLine(state: GameState, s: UnrestStory): { headline: string; meaning: string } {
  const club = state.clubs[s.clubId]!;
  const p = s.playerId ? state.players[s.playerId] : undefined;
  const pn = p ? `${p.firstName} ${p.lastName}` : 'a player';
  const coach = state.officials[club.headCoachId];
  const cn = coach ? `${coach.firstName} ${coach.lastName}` : 'the coach';
  const lead = 'If it’s true, he’s 15% cheaper and readier to move for eight weeks (other clubs can read it too).';
  switch (s.kind) {
    case 'frozen':
      return { headline: `${pn} frustrated at lack of minutes at ${club.name}`, meaning: lead };
    case 'bust-up':
      return { headline: `${pn} and ${cn} row at training`, meaning: `${lead} And now you know he's a hothead.` };
    case 'new-broom':
      return { headline: `Old favourites out under ${cn} at ${club.name}: ${pn} among them`, meaning: lead };
    case 'board':
      return { headline: `${club.name} board meet over ${cn}'s future`, meaning: 'A sacking may be coming. A new coach brings new needs, and may cancel briefs.' };
    case 'unsettled':
      return { headline: `${pn} struggling to settle at ${club.name}`, meaning: 'One of yours. A visit lifts his morale.' };
    case 'mercenary':
      return { headline: `${pn}'s camp wants a better deal at ${club.name}`, meaning: 'If it’s true, he’s readier to move for eight weeks, and the money will talk.' };
  }
}

/** The latest story about a player in the last eight weeks, true or not, for player lists. */
export function latestAbout(state: GameState, playerId: string): UnrestStory | undefined {
  return (state.unrest ?? []).find((s) => s.playerId === playerId && state.date - s.date < UNREST_DAYS && s.kind !== 'unsettled');
}
