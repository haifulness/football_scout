import { describe, expect, it } from 'vitest';
import { addDays, isTransferWindow, makeDate } from '../../src/engine/core/calendar';
import type { CountryId } from '../../src/engine/core/ids';
import { usd } from '../../src/engine/core/money';
import { generateWorld } from '../../src/engine/generation/world-generator';
import type { Deal } from '../../src/engine/model/deal';
import type { GameState } from '../../src/engine/model/world-state';
import { payRetainers, retainerOf } from '../../src/engine/systems/client-review';
import { resolveDeals } from '../../src/engine/systems/deals';
import { createCareer } from '../../src/engine/systems/scouting';

const eng = 'eng' as CountryId;

function setup(): GameState {
  const w = generateWorld(2468);
  createCareer(w, { name: 'Jo', nationality: eng, homeCountry: eng, background: 'agent-assistant', difficulty: 'easy' });
  w.scout!.money = usd(100_000);
  return w;
}

const agreed = (w: GameState, playerId: string, clubId: string, sellingClubId?: string): Deal =>
  ({ id: w.counters.deal++, playerId, clubId, sellingClubId, position: 'CM', stage: 'agreed', pitchedTo: ['coach'], prospect: false, openedOn: w.date, fee: usd(0), wage: usd(500), log: [] }) as unknown as Deal;

describe('free agents sign any time', () => {
  it('completes an agreed free-agent deal outside the window, and holds a club player until it opens', () => {
    const w = setup();
    w.date = makeDate(2026, 10, 14);
    expect(isTransferWindow(w.date)).toBe(false);
    const buyer = Object.values(w.clubs).find((c) => c.countryId === eng && c.tier === 4)!;
    buyer.transferBudget = usd(10_000_000);
    const free = w.players[w.freeAgents[0]!]!;
    const owned = Object.values(w.players).find((p) => p.clubId && p.clubId !== buyer.id)!;
    const a = agreed(w, free.id, buyer.id);
    const b = agreed(w, owned.id, buyer.id, owned.clubId);
    w.deals.unshift(a, b);
    resolveDeals(w, w.date);
    expect(a.stage).toBe('completed');
    expect(free.clubId).toBe(buyer.id);
    expect(b.stage).toBe('agreed');
  });
});

describe('client retainers', () => {
  it('pays each client monthly by tier, from his first full month, freelance only', () => {
    const w = setup();
    const english = Object.values(w.clubs).filter((c) => c.countryId === eng);
    const top = english.find((c) => c.tier === 1)!;
    const low = english.find((c) => c.tier === 4)!;
    expect(retainerOf(w, top.id)).toBeGreaterThan(retainerOf(w, low.id));
    expect(retainerOf(w, low.id)).toBeGreaterThan(0);

    const e = w.scout!.employment;
    if (e.mode !== 'freelance') throw new Error('expected freelance');
    e.clients = [top.id, low.id];
    const first = makeDate(2026, 9, 1);
    w.scout!.clientSince = { [top.id]: addDays(first, -60), [low.id]: addDays(first, -5) };
    const before = w.scout!.money;
    payRetainers(w, addDays(first, 1)); // not the 1st: nothing
    expect(w.scout!.money).toBe(before);
    payRetainers(w, first);
    expect(w.scout!.money - before).toBe(retainerOf(w, top.id)); // the new client pays next month
    expect(w.ledger[0]!.kind).toBe('retainer');

    w.scout!.employment = { mode: 'fulltime', clubId: top.id } as never;
    const mid = w.scout!.money;
    payRetainers(w, makeDate(2026, 10, 1));
    expect(w.scout!.money).toBe(mid);
  });
});

describe('sale commissions', () => {
  it('use the same sliding scale as signings', async () => {
    const { mandateCommission } = await import('../../src/engine/systems/market');
    const w = setup();
    const club = Object.values(w.clubs).find((c) => c.countryId === eng && c.tier === 2)!;
    const m = { clubId: club.id, commissionPct: 4 } as never;
    expect(mandateCommission(w, m, 400_000)).toBe(16_000); // all of a small fee counts
    expect(mandateCommission(w, m, 10_000_000)).toBe(77_000); // $500k + 25% of $4.5M + 6% of $5M, at 4%
  });
});
