import type { GameDate } from '../core/calendar';
import type { ClubId, PlayerId } from '../core/ids';

/** What a story in the press is about. */
export type PressKind = 'big-signing' | 'hit' | 'flop' | 'undercut' | 'rules' | 'client-lost' | 'season-won' | 'season-lost' | 'leak' | 'smear' | 'feud' | 'peace' | 'unsettled';

/** One thing said about you in the paper. */
export interface PressItem {
  id: number;
  date: GameDate;
  kind: PressKind;
  /** Who said it, and in what capacity. */
  speaker: string;
  role: 'rival' | 'pundit' | 'reporter' | 'agency' | 'you';
  quote: string;
  /** What it did to your press standing when it ran (it fades with time). */
  value: number;
  playerId?: PlayerId;
  clubId?: ClubId;
  rivalId?: number;
}

/** The kinds of question a reporter puts to you. */
export type QuestionKind = 'signing' | 'flop' | 'rival' | 'setback' | 'smear';
export type AnswerKey = 'talk-up' | 'credit' | 'back' | 'admit' | 'blame' | 'rise' | 'hit-back' | 'own' | 'point' | 'deny' | 'none';

/** A reporter wants a word, about something that just happened. */
export interface PressQuestion {
  id: number;
  kind: QuestionKind;
  askedOn: GameDate;
  /** No answer by then counts as "no comment". */
  expiresOn: GameDate;
  reporter: string;
  text: string;
  playerId?: PlayerId;
  clubId?: ClubId;
  /** The rival (or rival agency, by name) it's about. */
  rivalId?: number;
  rivalName?: string;
}

/** You and the media. Absent: you've never talked to them (older saves start here, quiet). */
export interface PressState {
  open: boolean;
  /** When you last opened your door to them. */
  since?: GameDate;
  /** The season you last went quiet: you can only do it once a season. */
  quietSeason?: number;
  items: PressItem[];
  nextId: number;
  /** A question waiting for your answer. */
  question?: PressQuestion;
  lastAskedOn?: GameDate;
  /** You pointed at this rival: his next jab at you counts double. */
  provoked?: number;
  /** When you hit back at a rival in print (the start of a feud). */
  hitBacks?: { rivalId?: number; name: string; date: GameDate }[];
  /** A war of words with one rival: until the season ends, or you make peace. */
  feud?: { rivalId: number; name: string; since: GameDate; until: GameDate };
}
