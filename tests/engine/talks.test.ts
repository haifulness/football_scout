import { describe, expect, it } from 'vitest';
import { addDays } from '../../src/engine/core/calendar';
import type { CountryId } from '../../src/engine/core/ids';
import { usd } from '../../src/engine/core/money';
import { Rng, clamp } from '../../src/engine/core/rng';
import { generateWorld } from '../../src/engine/generation/world-generator';
import type { Deal } from '../../src/engine/model/deal';
import type { GameState } from '../../src/engine/model/world-state';
import { hasTrait } from '../../src/engine/systems/character';
import { playerChance } from '../../src/engine/systems/deals';
import { createCareer } from '../../src/engine/systems/scouting';
import { talkFactors, talkStatus } from '../../src/engine/systems/talks';
import { isNewArrival } from '../../src/engine/systems/transfers';
import { unrestKeenness } from '../../src/engine/systems/unrest';

const eng = 'eng' as CountryId;

function setup(): GameState {
  const w = generateWorld(2468);
  createCareer(w, { name: 'Jo', nationality: eng, homeCountry: eng, background: 'agent-assistant', difficulty: 'easy' });
  w.scout!.money = usd(1_000_000);
  return w;
}

/** The odds as they were before talks were split into reasons. */
function oldChance(state: GameState, deal: Deal): number {
  const p = state.players[deal.playerId]!;
  const buyer = state.clubs[deal.clubId]!;
  const seller = p.clubId ? state.clubs[p.clubId] : undefined;
  const rapport = state.scout?.rapport[p.id] ?? 0;
  const tierGap = seller ? seller.tier - buyer.tier : 1;
  const ambitious = p.hidden.ambition >= 15;
  const raise = p.wage > 0 ? deal.wage / p.wage : 2;
  let x = 0.6 + rapport / 30 + tierGap * (tierGap > 0 ? 0.6 : 1.1) + (raise >= 1.3 ? 0.5 : 0);
  if (raise < 1) x -= (1 - raise) * 2;
  if (ambitious && tierGap < 0) x -= 1;
  if (seller && hasTrait(p, 'loyal')) x -= 0.7;
  if (hasTrait(p, 'mercenary')) x += raise >= 1.3 ? 0.6 : -0.4;
  if (!seller) x += 0.8;
  if (isNewArrival(p, state.date)) x -= 0.8;
  x += unrestKeenness(p, state.date);
  if (deal.mandateId !== undefined) x += 1;
  else if (deal.forEmployer) x += 0.5;
  if (deal.represented) x += 0.6;
  if (deal.wageDemand && deal.wage > deal.wageDemand) x += clamp((deal.wage / deal.wageDemand - 1) * 2.4, 0, 1.2);
  return clamp(1 / (1 + Math.exp(-x)), 0.03, 0.97);
}

export function sampleDeals(w: GameState, n = 500): Deal[] {
  const rng = new Rng(7);
  const players = Object.values(w.players);
  const clubs = Object.values(w.clubs);
  return Array.from({ length: n }, (_, i) => {
    const p = rng.pick(players);
    const club = rng.pick(clubs.filter((c) => c.id !== p.clubId).slice(0, 400));
    const demand = Math.max(200, Math.round(p.wage * rng.float(0.8, 1.6)));
    w.scout!.rapport[p.id] = rng.int(0, 60);
    return {
      id: i,
      playerId: p.id,
      clubId: club.id,
      sellingClubId: p.clubId,
      position: p.naturalPosition,
      stage: 'negotiating',
      wage: usd(Math.round(demand * rng.float(1, 1.4))),
      wageDemand: usd(demand),
      mandateId: rng.chance(0.1) ? 1 : undefined,
      forEmployer: rng.chance(0.1) || undefined,
      represented: rng.chance(0.1) || undefined,
      openedOn: w.date,
      log: [],
    } as unknown as Deal;
  });
}

describe('talks', () => {
  it('split into reasons, with game time and the seller added, leave the average odds where they were', () => {
    const w = setup();
    const deals = sampleDeals(w, 1500);
    const mean = (f: (d: Deal) => number) => deals.reduce((s, d) => s + f(d), 0) / deals.length;
    expect(Math.abs(mean((d) => playerChance(w, d)) - mean((d) => oldChance(w, d)))).toBeLessThan(0.02);
  });

  it('read as started, then name the biggest objection', () => {
    const w = setup();
    const club = Object.values(w.clubs).find((c) => c.countryId === eng && c.tier === 2)!;
    const buyer = Object.values(w.clubs).find((c) => c.countryId === eng && c.tier === 4)!;
    const p = w.players[club.squad.find((id) => w.players[id]!.wage > 0)!]!;
    w.scout!.rapport[p.id] = 40;
    const deal = { id: 1, playerId: p.id, clubId: buyer.id, sellingClubId: club.id, position: p.naturalPosition, stage: 'negotiating', wage: usd(p.wage), wageDemand: usd(p.wage), openedOn: w.date, signOff: { by: 'coach', date: w.date }, resolvesOn: addDays(w.date, 10), log: [] } as unknown as Deal;
    expect(talkStatus(w, deal).status).toBe('started');
    const later = addDays(w.date, 4);
    const t = talkStatus(w, deal, later);
    expect(t.status === 'objection' || t.status === 'mystery').toBe(true);
    // Two tiers down is the worst thing about this move.
    expect(t.factor!.key).toBe('step');
    expect(t.label).toBe('Doubts the step down');
    expect(talkFactors(w, deal).find((f) => f.key === 'step')!.value).toBeLessThan(0);
  });
});

describe('stepping in', () => {
  const make = (w: GameState, fromTier: number, toTier: number) => {
    const club = Object.values(w.clubs).find((c) => c.countryId === eng && c.tier === fromTier)!;
    const buyer = Object.values(w.clubs).find((c) => c.countryId === eng && c.tier === toTier)!;
    const p = w.players[club.squad.find((id) => w.players[id]!.wage > 0)!]!;
    w.scout!.rapport[p.id] = 45;
    buyer.transferBudget = usd(50_000_000);
    const deal = { id: 1, playerId: p.id, clubId: buyer.id, sellingClubId: club.id, position: p.naturalPosition, stage: 'negotiating', fee: usd(0), wage: usd(p.wage), wageDemand: usd(p.wage), openedOn: w.date, signOff: { by: 'coach', date: w.date }, resolvesOn: addDays(w.date, 10), log: [] } as unknown as Deal;
    w.deals.push(deal);
    return { deal, buyer, p };
  };

  it('asking the club to go higher lifts the wage and the odds, once, and costs goodwill with the coach', async () => {
    const { stepIn, moveOptions } = await import('../../src/engine/systems/talks');
    const w = setup();
    const { deal, buyer } = make(w, 3, 2);
    w.scout!.relationships[buyer.headCoachId] = 30;
    const before = playerChance(w, deal);
    expect(moveOptions(w, deal).map((m) => m.key)).toContain('raise');
    stepIn(w, deal, 'raise');
    expect(playerChance(w, deal)).toBeGreaterThan(before);
    expect(w.scout!.relationships[buyer.headCoachId]).toBe(26);
    expect(() => stepIn(w, deal, 'raise')).toThrow();
  });

  it('selling the project helps a step down; giving him time pushes the decision back', async () => {
    const { stepIn, moveOptions } = await import('../../src/engine/systems/talks');
    const w = setup();
    const { deal } = make(w, 2, 4);
    const before = playerChance(w, deal);
    expect(moveOptions(w, deal).find((m) => m.key === 'project')!.ok).toBe(true); // he trusts you: a phone call
    stepIn(w, deal, 'project');
    expect(playerChance(w, deal)).toBeGreaterThan(before);
    const decides = deal.resolvesOn!;
    deal.moves = { ...deal.moves };
    // Time is only offered for a loyal, settled or unknown objection; force one to test the push.
    const { settledOn } = await import('../../src/engine/systems/transfers');
    const p = w.players[deal.playerId]!;
    p.joinedOn = addDays(w.date, -20);
    expect(settledOn(p)).toBeDefined();
    stepIn(w, deal, 'time');
    expect(deal.resolvesOn).toBe(addDays(decides, 7));
  });

  it('walking away ends the talks with no mark against you', async () => {
    const { stepIn } = await import('../../src/engine/systems/talks');
    const w = setup();
    const { deal } = make(w, 3, 2);
    stepIn(w, deal, 'walk');
    expect(deal.stage).toBe('collapsed');
    expect(deal.reason).toBe('You walked away.');
  });
});

describe('game time and the seller', () => {
  it('a player behind the buyer\'s best worries about game time, and a promise eases it at a cost', async () => {
    const { stepIn, moveOptions, talkFactors: tf } = await import('../../src/engine/systems/talks');
    const { ovrAt } = await import('../../src/engine/systems/ratings');
    const w = setup();
    const buyer = Object.values(w.clubs).find((c) => c.countryId === eng && c.tier === 1)!;
    const club = Object.values(w.clubs).find((c) => c.countryId === eng && c.tier === 4)!;
    const p = w.players[club.squad.find((id) => w.players[id]!.naturalPosition !== 'GK')!]!;
    w.scout!.relationships[buyer.headCoachId] = 20;
    const deal = { id: 1, playerId: p.id, clubId: buyer.id, sellingClubId: club.id, position: p.naturalPosition, stage: 'negotiating', fee: usd(0), wage: usd(p.wage), wageDemand: usd(p.wage), openedOn: w.date, log: [] } as unknown as Deal;
    const best = Math.max(...buyer.squad.map((id) => w.players[id]!).filter((x) => (x.positions[p.naturalPosition] ?? 0) >= 0.75).map((x) => ovrAt(x, p.naturalPosition)));
    expect(ovrAt(p, p.naturalPosition)).toBeLessThan(best - 3);
    const minutes = () => tf(w, deal).find((f) => f.key === 'minutes')!;
    expect(minutes().value).toBe(-0.5);
    expect(minutes().known).toBe(true);
    expect(moveOptions(w, deal).some((m) => m.key === 'promise')).toBe(true);
    stepIn(w, deal, 'promise');
    expect(minutes().value).toBeCloseTo(0.1);
    expect(w.scout!.relationships[buyer.headCoachId]).toBe(17);
  });

  it('a sale for a client has no reluctant seller; a starter elsewhere does', async () => {
    const { talkFactors: tf } = await import('../../src/engine/systems/talks');
    const w = setup();
    const club = Object.values(w.clubs).find((c) => c.countryId === eng && c.tier === 3)!;
    const buyer = Object.values(w.clubs).find((c) => c.countryId === eng && c.tier === 3 && c.id !== club.id)!;
    const p = w.players[club.squad[0]!]!;
    const base = { id: 1, playerId: p.id, clubId: buyer.id, sellingClubId: club.id, position: p.naturalPosition, stage: 'negotiating', fee: usd(0), wage: usd(p.wage), openedOn: w.date, log: [] };
    expect(tf(w, { ...base, mandateId: 3 } as unknown as Deal).some((f) => f.key === 'seller')).toBe(false);
    expect(tf(w, base as unknown as Deal).find((f) => f.key === 'seller')!.value).toBeLessThan(0);
  });
});
