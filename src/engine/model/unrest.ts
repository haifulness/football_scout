import type { GameDate } from '../core/calendar';
import type { ClubId, PlayerId } from '../core/ids';

export type UnrestKind = 'frozen' | 'bust-up' | 'new-broom' | 'board' | 'unsettled' | 'mercenary';

/** One story in the paper's dressing-room column. */
export interface UnrestStory {
  date: GameDate;
  kind: UnrestKind;
  clubId: ClubId;
  playerId?: PlayerId;
  /** Idle talk has nothing behind it. */
  real: boolean;
}

/** A true story's effect on the player, while it lasts: cheaper, and readier to move. */
export interface PlayerUnrest {
  kind: UnrestKind;
  until: GameDate;
}
