# Phase 1: going public

## The switch
- Unlocks at reputation 15 (between assistants at 12 and mandates at 20), added to `UNLOCKS` with the text "The
  press know your name now. Open your door to them from the Career screen, or keep your head down."
- Career screen: an **Open to the media / Keep quiet** switch. You can go back to quiet, but not more than once a
  season (the press remember).
- State: `scout.press?: { open: boolean; since: GameDate; switchedOn?: GameDate; items: PressItem[]; standing:
  number }`. `items` keeps the last 30 stories for the paper and the reasons.

## Press standing
- −50 to +50, starts at 0, drifts 10% toward 0 each month, shown with a label and the top reasons ("Hit at Preston
  +6", "Ward says you undercut −3").
- What it does, small and visible:
  - warm or better: clients and consultations come about 15% more often, like the cut campaign spotlight used to;
  - cool or worse: a flop costs an extra 2 standing at the club, and the nemesis's rumours stick more (0.45 → 0.6).

## "You in the papers"
A new Touchline section, only when you're open. Up to three items a week, chosen from what happened since the last
issue:

| Event | Who speaks | Line (sample) | Press standing |
|---|---|---|---|
| Your signing over $1m, or for a top-tier club | a rival who likes you, or the nemesis | "Credit where it's due" / "Let's see if he lasts" | +2 |
| A hit | pundit | "The man has an eye" | +4 |
| A flop | pundit or the nemesis | "Where was the scouting?" | −4 |
| You signed a player for under 75% of his value | a rival agency or the nemesis | "He's breaking the price for all of us" | −2, +1 with clients (they like a bargain) |
| You took a deal a rival was chasing, or his client | that rival | "There are things you don't do on this circuit" | −2 |
| A client dropped you | reporter | "Another client walks" | −3 |
| You won the season head-to-head | pundit | "The circuit's man of the year" | +3 |

- The nemesis speaks most often; other rivals speak only about events that touched them.
- Each item links to the player, club or rival it's about.

## Files
`model/scout.ts` (press field), `systems/press.ts` (new: standing, items, reasons, monthly drift), hooks in
`placement-stories.ts`, `deals.ts` (completion), `nemesis.ts` (`nemesisScored`, season), `client-review.ts`,
`unlocks.ts`, `newspaper.ts` (section), `views.ts`, `index.ts` (`setPressOpen`, `pressView`), `career-screen.tsx`,
`gazette-screen.tsx`.

## Tests
- Quiet: no items, no standing changes, no extra effects.
- Each event writes one item with the right speaker and value; standing is the clamped sum and drifts monthly.
- The switch can't flip twice in a season.
- Balance: quiet runs unchanged.
