import type { GameDate } from '../core/calendar';
import { clamp } from '../core/rng';
import type { Deal } from '../model/deal';
import type { TraitId } from '../model/player';
import type { GameState } from '../model/world-state';
import { hasTrait, knownTraits } from './character';
import { isNewArrival } from './transfers';
import { unrestKeenness } from './unrest';

/**
 * Talks between a club and the player you brought them. The player's odds of saying yes are a sum of reasons, each
 * named here, so the deal can show what's helping and what's holding him back, and you can see when to step in.
 */

export type TalkFactorKey = 'step' | 'pay' | 'rapport' | 'loyal' | 'mercenary' | 'settled' | 'unrest' | 'free' | 'pushed' | 'represented';

export interface TalkFactor {
  key: TalkFactorKey;
  /** What it says when it's helping, or holding him back. */
  label: string;
  value: number;
  /** You'd know about it (a trait you haven't uncovered is a mystery). */
  known: boolean;
}

/** Where the sum starts. The factors are centred so that an ordinary objection reads below zero. */
export const TALK_BASE = 1.4;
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

  // The step: up is exciting, down is a worry (more so for an ambitious man).
  add('step', tierGap * (tierGap > 0 ? 0.6 : 1.1) - (ambitious && tierGap < 0 ? 1 : 0), 'Excited by the step up', 'Doubts the step down');
  // The money: a real raise helps, a pay cut hurts, and offering over his demand helps more.
  let pay = (raise >= 1.3 ? 0.5 : 0) - (raise < 1 ? (1 - raise) * 2 : 0) - 0.3;
  if (deal.wageDemand && deal.wage > deal.wageDemand) pay += clamp((deal.wage / deal.wageDemand - 1) * 2.4, 0, 1.2);
  add('pay', pay, 'Happy with the money', 'Salary below his hopes');
  add('rapport', rapport / 30 - 0.5, 'Trusts you', 'Unsure about you');
  if (seller && hasTrait(p, 'loyal')) add('loyal', -0.7, '', 'Attached to his club', traitKnown(state, deal, 'loyal'));
  if (hasTrait(p, 'mercenary')) add('mercenary', raise >= 1.3 ? 0.6 : -0.4, 'Likes the money', 'Chasing more money', traitKnown(state, deal, 'mercenary'));
  if (isNewArrival(p, state.date)) add('settled', -0.8, '', 'Only just settled');
  add('unrest', unrestKeenness(p, state.date), 'Unhappy where he is', '');
  if (!seller) add('free', 0.8, 'Wants a club', '');
  if (deal.mandateId !== undefined) add('pushed', 1, 'His club is pushing him out', '');
  else if (deal.forEmployer) add('pushed', 0.5, 'His club is open to offers', '');
  if (deal.represented) add('represented', 0.6, 'You speak for him', '');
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
};
