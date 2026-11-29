import { describe, expect, it } from 'vitest';
import type { CountryId } from '../../src/engine/core/ids';
import { usd } from '../../src/engine/core/money';
import { generateWorld } from '../../src/engine/generation/world-generator';
import type { Placement } from '../../src/engine/model/deal';
import { onSigningCompleted } from '../../src/engine/systems/employment';
import { createCareer } from '../../src/engine/systems/scouting';

const eng = 'eng' as CountryId;

describe('open-pitch signings', () => {
  it('start earning match bonuses once the club takes you on', () => {
    const w = generateWorld(2468);
    createCareer(w, { name: 'Jo', nationality: eng, homeCountry: eng, background: 'agent-assistant', difficulty: 'easy' });
    const e = w.scout!.employment;
    if (e.mode !== 'freelance') throw new Error('expected freelance');
    e.clients = [];
    w.scout!.reputation = 100;
    const club = Object.values(w.clubs).find((c) => c.countryId === eng && c.tier === 4)!;
    const pl = { id: 0, dealId: 0, playerId: club.squad[0]!, clubId: club.id, position: 'CM', signedOn: w.date, expiresOn: w.date + 999, fee: usd(0), ovrGap: 0, prospect: false, mode: 'freelance', open: true, bonus: usd(0), bonusPaid: true } as unknown as Placement;
    const ended = { ...pl, id: 1, endedOn: w.date } as Placement;
    w.placements.push(pl, ended);
    onSigningCompleted(w, club.id);
    expect(e.clients).toContain(club.id);
    expect(pl.open).toBeUndefined();
    expect(ended.open).toBe(true);
  });
});
