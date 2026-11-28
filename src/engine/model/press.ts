import type { GameDate } from '../core/calendar';
import type { ClubId, PlayerId } from '../core/ids';

/** What a story in the press is about. */
export type PressKind = 'big-signing' | 'hit' | 'flop' | 'undercut' | 'rules' | 'client-lost' | 'season-won' | 'season-lost';

/** One thing said about you in the paper. */
export interface PressItem {
  id: number;
  date: GameDate;
  kind: PressKind;
  /** Who said it, and in what capacity. */
  speaker: string;
  role: 'rival' | 'pundit' | 'reporter' | 'agency';
  quote: string;
  /** What it did to your press standing when it ran (it fades with time). */
  value: number;
  playerId?: PlayerId;
  clubId?: ClubId;
  rivalId?: number;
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
}
