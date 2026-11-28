import type { BoardPolicy } from './president';
import type { GameDate } from '../core/calendar';
import type { ClubId, CountryId, PlayerId, StaffId } from '../core/ids';
import type { USD } from '../core/money';
import type { Position } from './player';

/** Who signs off a proposal: the club's Head Coach. */
export type Official = 'coach';

export type DealStage =
  /** Signed off by the club: fee and terms are being worked out, the player is deciding. */
  | 'negotiating'
  /** Everyone agreed outside a transfer window: completes when the next window opens. */
  | 'agreed'
  | 'completed'
  /** The club said no (gate, money, or the official you pitched to). */
  | 'rejected'
  /** The player or his club said no. */
  | 'failed'
  /** Another club signed him first. */
  | 'hijacked'
  /** Something else ended it (retirement, he already moved, the club changed its mind). */
  | 'collapsed';

export interface DealLogEntry {
  date: GameDate;
  text: string;
  tone?: 'good' | 'bad' | 'neutral';
}

export interface Deal {
  id: number;
  playerId: PlayerId;
  /** The club you recommended him to. */
  clubId: ClubId;
  /** His club when you pitched (undefined = free agent). */
  sellingClubId?: ClubId;
  position: Position;
  stage: DealStage;
  /** Who you pitched to, in order. A second pitch means going over the first one's head. */
  pitchedTo: Official[];
  signOff?: { by: Official; date: GameDate };
  /** A club-level "no" (not good enough, can't afford it): asking the other official won't help. */
  clubLevelRejection?: boolean;
  /** Pitched by one of your assistants on a brief you handed him (he takes a cut). */
  delegatedTo?: number;
  /** Word of it reached the paper (once per deal). */
  leaked?: true;
  /** Problems in talks you've already been told about. */
  noted?: string[];
  /** How you stepped into talks, and when (each move once per deal). */
  moves?: Partial<Record<'raise' | 'project' | 'time' | 'promise', GameDate>>;
  /** The board had its say on a big signing (after the coach's yes). */
  boardChecked?: boolean;
  /** The board blocked the money. */
  boardBlocked?: boolean;
  /** The board's policy when it blocked the money (a change of direction lets you try again). */
  boardPolicy?: BoardPolicy;
  /** The coach who said no (a different coach may see it differently). */
  rejectedBy?: StaffId;
  /** Your estimate of him at this position when you pitched (to tell when you know more). */
  estimateThen?: number;
  /** Below the positional average, accepted on potential: no placement bonus later. */
  prospect: boolean;
  /** Selling for a client under a mandate: commission instead of placement bonuses. */
  mandateId?: number;
  /** A free agent you represent. */
  represented?: boolean;
  /** Full-time: selling your employer's player to another club without a brief (no commission, but the club notices). */
  forEmployer?: boolean;
  /** Pitched without a scouting agreement (freelance): half the signing bonus, no match bonuses. */
  open?: boolean;
  openedOn: GameDate;
  /** When negotiations conclude. */
  resolvesOn?: GameDate;
  completedOn?: GameDate;
  fee: USD;
  /** The wage offered to the player (you can offer more than he asks, up to the club's ceiling). */
  wage: USD;
  /** What he asked for when you pitched. */
  wageDemand?: USD;
  /** Last computed chance that the player and his club say yes, 0–1 (for the UI). */
  chance?: number;
  reason?: string;
  log: DealLogEntry[];
}

/** A completed signing that keeps paying the scout (payouts arrive with the economy phase). */
export interface Placement {
  id: number;
  dealId: number;
  playerId: PlayerId;
  clubId: ClubId;
  position: Position;
  signedOn: GameDate;
  /** Bonuses run for the player's first contract at the club. */
  expiresOn: GameDate;
  fee: USD;
  /** Player OVR minus the club's positional average when he signed. */
  ovrGap: number;
  prospect: boolean;
  /** Who he was when he signed (for specialties). */
  nationality?: CountryId;
  age?: number;
  /** Signed as a free agent. */
  free?: boolean;
  mode: 'freelance' | 'fulltime';
  /** Signed from an open pitch (no scouting agreement): half the signing bonus, no match bonuses. */
  open?: boolean;
  /** What you told the press about him: you talked him up, or backed him after a flop. Settled at his next verdict. */
  pressStake?: 'talked-up' | 'backed';
  /** The coach promised him minutes to get the deal done; checked at his first verdict. */
  minutesPromised?: true;
  /** One-off signing bonus (0 for prospects). */
  bonus: USD;
  bonusPaid: boolean;
  /** Match bonuses earned so far, by kind. */
  earnings: PlacementEarnings;
  /** Set when bonuses stop: contract ended or he left the club. */
  endedOn?: GameDate;
  endReason?: string;
  /** His club's matches since he signed, his minutes and ratings in them (for his verdict). */
  track?: { games: number; minutes: number; apps: number; ratingSum: number };
  /** 0–100: below 50 he's restless, below 25 he wants out. Absent: content (70). */
  morale?: number;
  /** Your last visit (it lifts his morale, once a month). */
  visitedOn?: GameDate;
  /** Six months in, then after his first season. */
  verdicts?: { date: GameDate; verdict: 'hit' | 'solid' | 'flop' }[];
  /** An academy graduate: your share of his next transfer fee, and whether it has been paid. */
  sellOnPct?: number;
  sellOnPaid?: boolean;
}

/** Match bonuses a placement has earned you, by kind. */
export interface PlacementEarnings {
  /** Playing (captains earn a quarter more). */
  appearance: number;
  /** Goals and assists. */
  goals: number;
  /** Keeping them out: clean sheets, and a defender's tackling. */
  cleanSheets: number;
  /** Older saves kept assists, tackles and captaincy apart. */
  assists?: number;
  tackles?: number;
  captain?: number;
}

export const emptyEarnings = (): PlacementEarnings => ({ appearance: 0, goals: 0, cleanSheets: 0 });

/** The three kinds, with an older save's assists, tackles and captaincy folded in. */
export function earningsByKind(e: PlacementEarnings | undefined): Record<PayoutKind, number> {
  if (!e) return { appearance: 0, goals: 0, cleanSheets: 0 };
  return { appearance: e.appearance + (e.captain ?? 0), goals: e.goals + (e.assists ?? 0), cleanSheets: e.cleanSheets + (e.tackles ?? 0) };
}

export const earningsTotal = (e: PlacementEarnings | undefined) => Object.values(earningsByKind(e)).reduce((a, b) => a + b, 0);

export type PayoutKind = 'appearance' | 'goals' | 'cleanSheets';

/** Bonuses one placed player earned you in one match (drives the matchday ticker). */
export interface PayoutEvent {
  playerId: PlayerId;
  clubId: ClubId;
  opponentId: ClubId;
  date: GameDate;
  home: boolean;
  score: [number, number];
  position: Position;
  items: { kind: PayoutKind; label: string; amount: USD }[];
  total: USD;
}

/** Something that happened to one of your deals during a time advance (drives the "Here we go" reveal). */
export interface DealEvent {
  dealId: number;
  kind: 'completed' | 'agreed' | 'failed' | 'hijacked' | 'collapsed';
  playerId: PlayerId;
  clubId: ClubId;
  text: string;
}
