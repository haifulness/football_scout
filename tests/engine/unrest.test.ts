import { describe, expect, it } from 'vitest';
import { addDays, toParts } from '../../src/engine/core/calendar';
import type { CountryId } from '../../src/engine/core/ids';
import { usd } from '../../src/engine/core/money';
import { generateWorld } from '../../src/engine/generation/world-generator';
import type { Deal } from '../../src/engine/model/deal';
import type { GameState } from '../../src/engine/model/world-state';
import { playerChance } from '../../src/engine/systems/deals';
import { createCareer } from '../../src/engine/systems/scouting';
import { transferFee } from '../../src/engine/systems/transfers';
import { UNREST_DAYS, unrestOf, unrestTick, yourRead } from '../../src/engine/systems/unrest';
import { advanceDays } from '../../src/engine/tick';

const eng = 'eng' as CountryId;

function setup(): GameState {
  const w = generateWorld(2468);
  createCareer(w, { name: 'Jo', nationality: eng, homeCountry: eng, background: 'agent-assistant', difficulty: 'easy' });
  w.scout!.money = usd(1_000_000);
  return w;
}

describe('the dressing room', () => {
  it('a true story makes him cheaper and keener for eight weeks', () => {
    const w = setup();
    const club = Object.values(w.clubs).find((c) => c.countryId === eng && c.tier === 3)!;
    const p = w.players[club.squad[0]!]!;
    const fee = transferFee(w, p);
    const buyer = Object.values(w.clubs).find((c) => c.countryId === eng && c.tier === 2)!;
    const deal = { playerId: p.id, clubId: buyer.id, sellingClubId: club.id, wage: usd(p.wage), position: p.naturalPosition } as unknown as Deal;
    const keen = playerChance(w, deal);
    p.unrest = { kind: 'frozen', until: addDays(w.date, UNREST_DAYS) };
    expect(transferFee(w, p)).toBeLessThan(fee * 0.9);
    expect(playerChance(w, deal)).toBeGreaterThan(keen);
    w.date = addDays(w.date, UNREST_DAYS);
    expect(unrestOf(p, w.date)).toBeUndefined();
    expect(transferFee(w, p)).toBe(fee);
  });

  it('reports a regular who has lost his place, with idle talk alongside, and your read only when you know him', () => {
    const w = setup();
    advanceDays(w, 90); // well into the season
    while (toParts(w.date).weekday !== 1) w.date = addDays(w.date, 1);
    w.unrest = [];
    unrestTick(w, w.date);
    const stories = w.unrest!;
    expect(stories.length).toBeGreaterThan(0);
    expect(stories.some((s) => !s.real)).toBe(true);
    const idle = stories.find((s) => !s.real && s.playerId)!;
    expect(yourRead(w, idle)).toBeUndefined();
    w.knowledge[idle.playerId!] = { level: 60, lastUpdated: w.date };
    expect(yourRead(w, idle)).toBe('false');
    // Idle talk has no effect on the player.
    expect(w.players[idle.playerId!]!.unrest).toBeUndefined();
  });
});
