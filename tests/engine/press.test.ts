import { describe, expect, it } from 'vitest';
import { addDays } from '../../src/engine/core/calendar';
import type { CountryId } from '../../src/engine/core/ids';
import { usd } from '../../src/engine/core/money';
import { generateWorld } from '../../src/engine/generation/world-generator';
import type { GameState } from '../../src/engine/model/world-state';
import {
  WARM,
  pressBoost,
  pressLabel,
  pressOnSigning,
  pressOnVerdict,
  pressReasons,
  pressStanding,
  pressSwitchCheck,
  rumourSticks,
  setPressOpen,
} from '../../src/engine/systems/press';
import { createCareer } from '../../src/engine/systems/scouting';

const eng = 'eng' as CountryId;

function setup(rep = 20): GameState {
  const w = generateWorld(2468);
  createCareer(w, { name: 'Jo', nationality: eng, homeCountry: eng, background: 'agent-assistant', difficulty: 'easy' });
  w.scout!.reputation = rep;
  w.scout!.money = usd(100_000);
  return w;
}
const someone = (w: GameState) => {
  const club = Object.values(w.clubs).find((c) => c.countryId === eng && c.tier === 3)!;
  const p = w.players[club.squad[0]!]!;
  return { club, p, name: `${p.firstName} ${p.lastName}` };
};

describe('the press', () => {
  it('opens at reputation 15, and writes nothing about a quiet scout', () => {
    const w = setup(10);
    expect(pressSwitchCheck(w, true).ok).toBe(false);
    w.scout!.reputation = 15;
    const { club, p, name } = someone(w);
    pressOnVerdict(w, { playerId: p.id, playerName: name, clubId: club.id, verdict: 'hit' }, w.date);
    expect(w.scout!.press).toBeUndefined();
    expect(pressStanding(w)).toBe(0);
    expect(pressSwitchCheck(w, true).ok).toBe(true);
  });

  it('records what happened, and standing is the fading sum of it', () => {
    const w = setup();
    setPressOpen(w, true);
    const { club, p, name } = someone(w);
    pressOnVerdict(w, { playerId: p.id, playerName: name, clubId: club.id, verdict: 'hit' }, w.date);
    pressOnVerdict(w, { playerId: p.id, playerName: name, clubId: club.id, verdict: 'flop' }, w.date);
    pressOnVerdict(w, { playerId: p.id, playerName: name, clubId: club.id, verdict: 'hit' }, w.date);
    expect(pressStanding(w)).toBe(4);
    expect(pressReasons(w).reduce((s, r) => s + r.value, 0)).toBeCloseTo(4);
    expect(pressStanding(w, addDays(w.date, 60))).toBeCloseTo(2);
    // A story is dated when it happened, not when it was filed.
    pressOnVerdict(w, { playerId: p.id, playerName: name, clubId: club.id, verdict: 'hit' }, addDays(w.date, -60));
    expect(w.scout!.press!.items[0]!.date).toBe(addDays(w.date, -60));
    expect(pressStanding(w)).toBeCloseTo(6);
    expect(pressLabel(pressStanding(w))).toBe('neutral');
  });

  it('calls a cheap deal undercutting, and talks about a big one', () => {
    const w = setup();
    setPressOpen(w, true);
    w.scout!.nemesis = { rivalId: w.rivals[0]!.id, since: w.date, steals: 0, clientsTaken: 0, won: 0, lost: 0, history: [] };
    const { club, p, name } = someone(w);
    const before = w.scout!.relationships[club.headCoachId] ?? 0;
    pressOnSigning(w, { playerId: p.id, playerName: name, clubId: club.id, fee: 600_000, value: 1_000_000 }, w.date);
    const kinds = w.scout!.press!.items.map((i) => i.kind);
    expect(kinds).toContain('undercut');
    expect(w.scout!.relationships[club.headCoachId]).toBe(before + 1);
    pressOnSigning(w, { playerId: p.id, playerName: name, clubId: club.id, fee: 2_000_000, value: 2_000_000 }, addDays(w.date, 1));
    expect(w.scout!.press!.items[0]!.kind).toBe('big-signing');
  });

  it('warm press brings work, cool press makes rumours stick', () => {
    const w = setup();
    setPressOpen(w, true);
    const { club, p, name } = someone(w);
    expect(pressBoost(w)).toBe(1);
    for (let i = 0; i < 3; i++) pressOnVerdict(w, { playerId: p.id, playerName: name, clubId: club.id, verdict: 'hit' }, w.date);
    expect(pressStanding(w)).toBeGreaterThanOrEqual(WARM);
    expect(pressBoost(w)).toBeGreaterThan(1);
    for (let i = 0; i < 6; i++) pressOnVerdict(w, { playerId: p.id, playerName: name, clubId: club.id, verdict: 'flop' }, w.date);
    expect(rumourSticks(w)).toBeGreaterThan(0.45);
  });

  it('lets you go quiet once a season, which wipes the slate', () => {
    const w = setup();
    setPressOpen(w, true);
    const { club, p, name } = someone(w);
    pressOnVerdict(w, { playerId: p.id, playerName: name, clubId: club.id, verdict: 'flop' }, w.date);
    setPressOpen(w, false);
    expect(pressStanding(w)).toBe(0);
    setPressOpen(w, true);
    expect(pressStanding(w)).toBe(0);
    expect(pressSwitchCheck(w, false).ok).toBe(false);
  });
});
