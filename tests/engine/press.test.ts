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

describe('press questions', () => {
  it('asks once a week after a big moment, and an unanswered question lapses', async () => {
    const { pressTick } = await import('../../src/engine/systems/press');
    const w = setup();
    setPressOpen(w, true);
    const { club, p, name } = someone(w);
    pressOnVerdict(w, { playerId: p.id, playerName: name, clubId: club.id, verdict: 'flop' }, w.date);
    const q = w.scout!.press!.question!;
    expect(q.kind).toBe('flop');
    expect(w.news[0]!.forYou).toBe(true);
    // Another moment the same week: no second question.
    pressOnVerdict(w, { playerId: p.id, playerName: name, clubId: club.id, verdict: 'flop' }, addDays(w.date, 2));
    expect(w.scout!.press!.question!.id).toBe(q.id);
    pressTick(w, addDays(q.expiresOn, 1));
    expect(w.scout!.press!.question).toBeUndefined();
  });

  it('settles talking a player up on his verdict, both ways', async () => {
    const { answerPress } = await import('../../src/engine/systems/press');
    for (const verdict of ['hit', 'flop'] as const) {
      const w = setup();
      setPressOpen(w, true);
      const { club, p, name } = someone(w);
      w.placements.push({ id: 0, playerId: p.id, clubId: club.id } as never);
      pressOnSigning(w, { playerId: p.id, playerName: name, clubId: club.id, fee: 2_000_000, value: 2_000_000 }, w.date);
      expect(w.scout!.press!.question?.kind).toBe('signing');
      answerPress(w, 'talk-up');
      expect(w.placements[0]!.pressStake).toBe('talked-up');
      const before = pressStanding(w);
      pressOnVerdict(w, { playerId: p.id, playerName: name, clubId: club.id, verdict }, w.date);
      expect(w.placements[0]!.pressStake).toBeUndefined();
      expect(pressStanding(w) - before).toBeCloseTo(verdict === 'hit' ? 3 + 4 : -2 - 4);
    }
  });

  it('blaming the coach costs you with him, and hitting back draws a reply', async () => {
    const { answerPress } = await import('../../src/engine/systems/press');
    const w = setup();
    setPressOpen(w, true);
    const { club, p, name } = someone(w);
    w.scout!.relationships[club.headCoachId] = 30;
    pressOnVerdict(w, { playerId: p.id, playerName: name, clubId: club.id, verdict: 'flop' }, w.date);
    answerPress(w, 'blame');
    expect(w.scout!.relationships[club.headCoachId]).toBe(22);
    expect(w.scout!.press!.items[0]!.role).toBe('you');

    const r = w.rivals[0]!;
    w.scout!.press!.lastAskedOn = undefined;
    const { pressOnTakenChase } = await import('../../src/engine/systems/press');
    pressOnTakenChase(w, r, { playerId: p.id, playerName: name, clubId: club.id }, w.date);
    expect(w.scout!.press!.question?.kind).toBe('rival');
    answerPress(w, 'hit-back');
    expect(w.scout!.press!.items[0]!.role).toBe('rival');
    expect(w.scout!.press!.hitBacks?.[0]?.rivalId).toBe(r.id);
  });
});

describe('leaks, feuds and printed rumours', () => {
  it('a quiet scout never leaks; an open one may, which costs 5% and can draw a rival', async () => {
    const { pressTick } = await import('../../src/engine/systems/press');
    const { toParts } = await import('../../src/engine/core/calendar');
    const w = setup();
    const { club, p } = someone(w);
    const buyer = Object.values(w.clubs).find((c) => c.countryId === eng && c.tier === 2)!;
    const deal = { id: 1, playerId: p.id, clubId: buyer.id, sellingClubId: club.id, position: p.naturalPosition, stage: 'negotiating', fee: usd(10_000_000), log: [] } as never as import('../../src/engine/model/deal').Deal;
    w.deals.push(deal);
    let d = w.date;
    const mondays: number[] = [];
    while (mondays.length < 60) {
      if (toParts(d).weekday === 1) mondays.push(d);
      d = addDays(d, 1);
    }
    for (const m of mondays) pressTick(w, m as never);
    expect(deal.leaked).toBeUndefined();
    setPressOpen(w, true);
    for (const m of mondays) pressTick(w, m as never);
    expect(deal.leaked).toBe(true);
    expect(deal.fee).toBe(10_500_000);
    expect(w.scout!.press!.items.some((i) => i.kind === 'leak')).toBe(true);
  });

  it('two jabs in a month start a feud; peace ends it for 2 press', async () => {
    const { pressOnTakenChase, makePeace, feudWith } = await import('../../src/engine/systems/press');
    const w = setup();
    setPressOpen(w, true);
    const { club, p, name } = someone(w);
    const r = w.rivals[0]!;
    pressOnTakenChase(w, r, { playerId: p.id, playerName: name, clubId: club.id }, w.date);
    expect(feudWith(w)).toBeUndefined();
    pressOnTakenChase(w, r, { playerId: p.id, playerName: name, clubId: club.id }, addDays(w.date, 10));
    expect(feudWith(w)).toBe(r.id);
    const before = pressStanding(w);
    makePeace(w);
    expect(feudWith(w)).toBeUndefined();
    expect(pressStanding(w) - before).toBeCloseTo(-2);
  });

  it('a printed rumour can be denied, which clears most of it at the club', async () => {
    const { pressOnSmear, answerPress } = await import('../../src/engine/systems/press');
    const w = setup();
    setPressOpen(w, true);
    const { club } = someone(w);
    const r = w.rivals[0]!;
    w.scout!.smears = { [club.id]: { rivalId: r.id, date: w.date, amount: 10 } };
    pressOnSmear(w, r, club.id, w.date);
    expect(w.scout!.press!.question?.kind).toBe('smear');
    answerPress(w, 'deny');
    expect(w.scout!.smears![club.id]!.amount).toBe(5);
    expect(w.scout!.smears![club.id]!.cleared).toBe(true);
  });
});
