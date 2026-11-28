# Talks you can read and steer

**Status:** done 2026-11-28 (all three phases).

## Today
After the club signs off, a deal sits in `negotiating` for 7–14 days (`deals.ts`, `resolvesOn`). Then one roll
against `playerChance` decides it. The deals screen shows only "62% he agrees". `playerChance` is already a sum of
reasons: tier gap, raise, your rapport, ambition, the loyal and mercenary traits, free agent, mandate or employer
sale, represented, wage over demand, and the new-arrival penalty. You can't see them and can't act on them.

## Change
1. [Talks with a status](phase-01-status.md): `playerChance` is split into named factors. The deal shows a status
   built from the day in talks and the biggest objection, plus the factors you know about. The inbox tells you when
   talks turn sour. The odds are exactly today's.
2. [Stepping in](phase-02-stepping-in.md): one fix per objection, each usable once per deal and each with a cost.
   The odds move when you act, and the roll still decides on the last day.
3. [Game time and a reluctant seller](phase-03-new-objections.md): two objections the game doesn't model yet. Their
   average is cancelled by a small lift to the baseline, so a bot that never steps in sees the same odds. A promise
   of minutes is checked later, at the player's verdict.

## Rules
- Every status comes from a factor that's really in the sum. No flavour that doesn't move the odds.
- You see a factor only if you could know it: a trait you haven't uncovered shows as "Something is holding him
  back".
- No schema bump: new deal fields are optional, and an old save's open deal reads as "Talks started".

## Acceptance
- Phase 1: `playerChance` returns identical values on a sample of 500 deals (a test).
- Phase 3: the mean chance across that sample moves by under 2 points. Balance on seeds 4242, 77, 913, 101 and 202
  in freelance, and 4242, 77 and 913 in job mode, within the usual noise.
- Each phase is checked in the browser on a staged save and gets its own commit.
