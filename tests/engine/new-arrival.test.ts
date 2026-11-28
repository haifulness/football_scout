import { describe, expect, it } from 'vitest';
import { addDays, makeDate } from '../../src/engine/core/calendar';
import type { CountryId } from '../../src/engine/core/ids';
import { usd } from '../../src/engine/core/money';
import { generateWorld } from '../../src/engine/generation/world-generator';
import type { Club } from '../../src/engine/model/club';
import type { GameState } from '../../src/engine/model/world-state';
import { defaultPitchPosition, newArrivalCheck, pitch } from '../../src/engine/systems/deals';
import { createCareer } from '../../src/engine/systems/scouting';
import { aiTransferWeek, bigStepUp, isNewArrival, settledOn } from '../../src/engine/systems/transfers';
import { Engine } from '../../src/engine/index';

const eng = 'eng' as CountryId;

function setup(): GameState {
  const w = generateWorld(2468);
  createCareer(w, { name: 'Jo', nationality: eng, homeCountry: eng, background: 'agent-assistant', difficulty: 'easy' });
  w.scout!.reputation = 100;
  w.scout!.money = usd(1_000_000);
  return w;
}

/** The best-paid outfield player at a fourth-tier English club, another club of that tier, and a top-flight club. */
function cast(w: GameState) {
  const english = Object.values(w.clubs).filter((c) => c.countryId === eng);
  const [home, near] = english.filter((c) => c.tier === 4);
  const p = home!.squad.map((id) => w.players[id]!).filter((x) => x.naturalPosition !== 'GK').sort((a, b) => b.wage - a.wage)[0]!;
  return { p, home: home!, near: near!, far: english.find((c) => c.tier === 1) as Club };
}

describe('a player in his first season at a new club', () => {
  it('stays until the first 1 July at least four months after he joined', () => {
    const w = setup();
    const { p } = cast(w);
    p.joinedOn = makeDate(2026, 8, 20);
    expect(settledOn(p)).toBe(makeDate(2027, 7, 1));
    p.joinedOn = makeDate(2027, 1, 15);
    expect(settledOn(p)).toBe(makeDate(2027, 7, 1));
    p.joinedOn = makeDate(2027, 5, 1); // late spring: the summer is too soon
    expect(settledOn(p)).toBe(makeDate(2028, 7, 1));
    p.joinedOn = undefined;
    expect(isNewArrival(p, w.date)).toBe(false);
  });

  it('turns down a small step up, but not a much bigger club or a much bigger wage', () => {
    const w = setup();
    const { p, home, near, far } = cast(w);
    p.joinedOn = addDays(w.date, -30);
    expect(isNewArrival(p, w.date)).toBe(true);
    expect(bigStepUp(w, p, near, p.wage)).toBe(false);
    expect(bigStepUp(w, p, near, usd(Math.ceil(p.wage * 1.6)))).toBe(true);
    expect(bigStepUp(w, p, far, p.wage)).toBe(true);
    expect(home.tier - far.tier).toBeGreaterThanOrEqual(2);

    const pos = defaultPitchPosition(p, near);
    const check = newArrivalCheck(w, p, near, pos, p.wage);
    expect(check.ok).toBe(false);
    expect(check.reason).toContain(home.name);
    w.scout!.location = near.cityId;
    const e = w.scout!.employment;
    if (e.mode === 'freelance') e.clients.push(near.id);
    expect(() => pitch(w, { playerId: p.id, clubId: near.id, position: pos, to: 'headCoach' as never, wage: p.wage })).toThrow(/won't move again/);
  });

  it('is left alone by the AI market', () => {
    const w = setup();
    const fresh = Object.values(w.players).filter((p) => p.clubId).slice(0, 400);
    for (const p of fresh) p.joinedOn = addDays(w.date, -10);
    const { moved } = aiTransferWeek(w, w.date, { label: 'test', chance: 1, premium: 1 } as never);
    const ids = new Set(fresh.map((p) => p.id));
    expect(moved.some((id) => ids.has(id))).toBe(false);
  });

  it('shows as a new arrival in lists, and is blocked where no offer could tempt him', () => {
    const e = new Engine();
    e.generate(4242);
    e.createCareer({ name: 'Jo', nationality: eng, homeCountry: eng, background: 'analyst', difficulty: 'easy' });
    const s = (e as unknown as { state: GameState }).state;
    const english = Object.values(s.clubs).filter((c) => c.countryId === eng);
    const top = english.find((c) => c.tier === 1)!;
    const second = english.find((c) => c.tier === 2)!;
    // A first-team regular at a top club: a second-tier club can't be a step up, nor out-pay him by 60%.
    const p = top.squad.map((id) => s.players[id]!).sort((a, b) => b.wage - a.wage)[0]!;
    p.joinedOn = addDays(s.date, -10);
    const row = (e as unknown as { playerRow: (x: typeof p) => { newArrivalUntil?: number } }).playerRow(p);
    expect(row.newArrivalUntil).toBe(settledOn(p));
    expect(e.getPitchBlocks(second.id)[p.id]?.why).toBe('new');
    p.joinedOn = undefined;
    expect(e.getPitchBlocks(second.id)[p.id]).toBeUndefined();
  });
});
