# Phase 2: stepping in

Each fix answers one objection, can be used once per deal, costs something, and is offered only while that objection
shows. Stored on the deal as `moves?: Partial<Record<MoveKey, GameDate>>`.

| Objection | Move | Effect on his odds | Cost |
|---|---|---|---|
| Salary below his hopes | **Ask the club to go higher**: the wage rises to the club's ceiling | recomputed from the new wage (often +10–20 pts) | −4 rapport with the buying coach; the club's wage room shrinks |
| Doubts the step down | **Sell him the project** (meet him) | +0.6 to the `step` factor | a player meeting: travel, a day, the fee |
| Unsure about you | **Meet him** | the meeting's normal rapport gain feeds `rapport` | a player meeting |
| Attached to his club / only just settled | **Give him time**: talks run 7 days longer | +0.4 to that factor | the deal stays open longer (rivals can hijack it) |
| Any | **Walk away** | the deal ends now, with no failed-deal penalty at the club | nothing |

- A move is refused with a reason when it can't apply: no wage room, already used, or not in the city for a meeting
  (a phone call is enough once he trusts you, rapport 40 or more).
- The deal log records each move and the new chance ("You sold him the project: 48% → 61%").
- The bot doesn't step in, so balance doesn't change in this phase.

## Files
`systems/deals.ts` (`stepIn(state, dealId, move)`, factor adjustments from `deal.moves`), `systems/fieldwork.ts`
(reuse the player meeting), `index.ts` (`stepIn`, the moves available in `DealView`), `views.ts`,
`deals-screen.tsx` (buttons under the status, with the cost on the button).

## Tests
- Each move applies once, only for its objection, and moves the odds the stated way.
- Raising the wage respects the ceiling and the club's wage room, and costs the coach's rapport.
- Giving him time pushes `resolvesOn` back 7 days; walking away leaves no failed-deal mark.

## Done 2026-11-28
- Built: "Ask the club to go higher" (wage to the club's ceiling, −4 with the coach, refused with the club's reason
  when it can't afford it), "Sell him the project" (+0.6 to the step; a phone call once he trusts you at 40, otherwise
  a meeting where he is, which takes a day), "Give him time" (+0.4 to loyal or settled, decision 7 days later; also
  offered for an objection you can't see), and "Walk away" (no mark at the club).
- "Meet him" isn't a separate move: an "Unsure about you" deal keeps the existing "Meet him to raise the odds" button,
  and the meeting's rapport feeds the odds directly.
- The bot doesn't step in, so balance doesn't change.
- Browser check (phases 1 and 2) on a staged deal: the card showed "Doubts the step down", the reasons, and the moves
  (the raise greyed out with the club's reason). Selling the project logged "50% → 65%". No console errors.
  Suite: 377 passing.
