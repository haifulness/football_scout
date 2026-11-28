# Phase 3: game time and a reluctant seller

## Worried about game time
- A new factor `minutes`. It compares his level at the deal's position with the buying club's best player there:
  clearly behind gives −0.5, about level −0.2, clearly ahead +0.3. It's known to you when you know the club's squad
  (an active club read or a contact), and otherwise reads "Something is holding him back".
- New move: **Ask the coach to promise minutes**, +0.6 to `minutes`, costs −3 rapport with the coach.
  - The promise is stored on the placement.
  - At his six-month verdict (`placement-stories.ts`): if he played under 30% of the minutes, the coach takes −6
    rapport and the player's morale drops.
  - If he played, nothing happens: you kept your word.

## Club dragging its feet
- A new factor `seller` for a player at a club that isn't selling. It's absent for a mandate, an employer sale or a
  free agent. Starter at his club −0.4, squad player −0.1, a club of a lower tier than the buyer +0.2.
- Today a failed deal blames the seller 40% of the time at random. Now the failure reason follows the biggest
  objection, so "Plymouth wouldn't sell" happens when the seller was the problem.
- No move fixes it. The only thing you can do is give him time: "he pushes for the move", +0.3.

## Balance
- Add a constant to the base so the mean chance over 500 sample deals stays within 2 points of before (a test pins
  it).
- Run the five freelance seeds and three job seeds.

## Files
`systems/deals.ts` (factors, failure reason, promise), `model/deal.ts` (`minutesPromised` on the placement),
`systems/placement-stories.ts` (check the promise), `views.ts`, `deals-screen.tsx`.

## Tests
- `minutes` and `seller` read the squad correctly; mandates and free agents have no `seller` factor.
- A broken promise costs the coach's rapport at the verdict; a kept one costs nothing.
- The failure reason names the seller only when `seller` was the biggest objection.
- The mean chance moves by under 2 points.
