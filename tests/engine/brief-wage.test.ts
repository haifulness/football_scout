import { describe, expect, it } from 'vitest';
import type { CountryId } from '../../src/engine/core/ids';
import { usd } from '../../src/engine/core/money';
import { generateWorld } from '../../src/engine/generation/world-generator';
import type { Mission } from '../../src/engine/model/mission';
import { createCareer } from '../../src/engine/systems/scouting';
import { canAfford, wageRoom, wageRoomFor } from '../../src/engine/systems/transfers';

const eng = 'eng' as CountryId;

describe('a brief’s agreed wage', () => {
  it('lets a signing for that position past the usual wage room, up to the agreed wage', () => {
    const w = generateWorld(2468);
    createCareer(w, { name: 'Jo', nationality: eng, homeCountry: eng, background: 'agent-assistant', difficulty: 'easy' });
    const club = Object.values(w.clubs).find((c) => c.countryId === eng && c.tier === 3)!;
    club.transferBudget = usd(10_000_000);
    const room = wageRoom(w, club);
    const agreed = usd(room + 3_000);
    w.missions.push({ id: 999, clubId: club.id, position: 'RB', status: 'active', requirements: [], preferences: { maxWage: agreed, keyAttributes: [], idealAge: [21, 28], discussedOn: w.date } } as unknown as Mission);

    const wage = usd(room + 2_000);
    expect(canAfford(w, club, usd(0), wage).ok).toBe(false);
    expect(canAfford(w, club, usd(0), wage, 'CB').ok).toBe(false);
    expect(canAfford(w, club, usd(0), wage, 'RB').ok).toBe(true);
    expect(canAfford(w, club, usd(0), usd(agreed + 1), 'RB').ok).toBe(false);
    expect(wageRoomFor(w, club, 'RB')).toBe(agreed);
    expect(wageRoomFor(w, club, 'CB')).toBe(room);
  });
});
