# Phase 1: talks with a status

## Factors
- `talkFactors(state, deal): TalkFactor[]` with `{ key, label, value, known }`, one entry per term in today's
  `playerChance`:

| key | label (when it hurts / when it helps) |
|---|---|
| `step` | "Doubts the step down" / "Excited by the step up" |
| `pay` | "Salary below his hopes" / "Happy with the money" |
| `rapport` | "Unsure about you" / "Trusts you" |
| `loyal` | "Attached to his club" |
| `mercenary` | "Chasing the money" (either sign) |
| `settled` | "Only just settled" |
| `free`, `pushed`, `represented` | "Wants a club", "His club is pushing him out", "You speak for him" |

- `playerChance` becomes `clamp(sigmoid(base + Σ value))` over that list. A parity test pins it to today's values.
- `known`: trait factors (`loyal`, `mercenary`) are known only if you've uncovered the trait. Others are always known.

## Status
Shown on the deal card and in the deal log:
- **Talks started:** the first 2 days.
- After that, from the most negative known factor (below −0.4):
  - **Stalling over salary** (`pay`);
  - **Doubts the step down** (`step`);
  - **Attached to his club** (`loyal`);
  - **Only just settled** (`settled`);
  - **Unsure about you** (`rapport`).
- An unknown negative factor shows **Something is holding him back**.
- **Going smoothly**: no factor below −0.4 and a chance of 60% or more.
- **Close to a deal**: the last 2 days with a chance of 70% or more.

## Telling you when to step in
- When the status turns from smooth or started to a problem, one inbox item: "Talks with X are stalling over salary".
  It links to the deal. At most once per deal per status.
- `DealView` gains `status`, `statusLabel`, `factors` (known ones, sorted by size) and `daysLeft`.

## Files
`systems/deals.ts` (`talkFactors`, `talkStatus`, `playerChance` refactor, the inbox note in `resolveDeals`),
`views.ts` (`DealView`), `index.ts` (`dealView`), `ui/screens/deals-screen.tsx` (status line and factor chips).

## Tests
- Parity: `playerChance` is unchanged on 500 generated deals.
- Status picks the biggest known objection; unknown traits read "Something is holding him back".
- One inbox note when talks turn sour, not one a day.

## Done 2026-11-28
- `systems/talks.ts`: `talkFactors` names every term of the old sum; `playerChance` is now `oddsFrom(talkFactors)`. The
  pay and rapport factors are centred (−0.3 and −0.5, with the base raised to 1.4 to match), so an ordinary objection
  reads below zero. A test pins the odds to the old formula on 500 sample deals.
- An objection is any known factor at −0.25 or worse (the plan said −0.4, which hid most salary problems).
- The deal card shows the status under the clubs, and "What's on his mind" chips when opened. The inbox note fires
  once per problem per deal.
- Browser check folded into phase 2's.
