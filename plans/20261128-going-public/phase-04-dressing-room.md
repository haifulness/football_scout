# Phase 4: dressing-room rumours

## Idea
The paper also reports when things go sour among clubs, coaches and players: a player frozen out, a bust-up at
training, a board losing faith in its coach, a signing who can't settle. Most of it is true and is a lead for a scout.
Some of it is idle talk. Your knowledge tells you which is which.

This column is about other people, so it runs whether you're open to the media or quiet.

## What it reports (all from data the game already has)
| Story | Real when | What it means for you |
|---|---|---|
| **Frozen out**: "X frustrated at lack of minutes" | after 8+ league games, a player at or above his club's positional average has played under 30% of the minutes | for 8 weeks his fee is 15% lower and he's readier to move (a bonus on his decision) |
| **Bust-up**: "X and the coach row at training" | a frozen-out player with the hothead trait | as above, and the paper reveals the trait to you |
| **Board doubts**: "Board meet over the coach's future" | coach pressure ≥ 0.35 (the carousel's own measure) | a sacking is likely: a new coach brings new needs, and briefs may be cancelled |
| **New broom**: "Old favourites out under the new coach" | a coach appointed in the last 60 days, and regulars from before who have lost their place | those players count as frozen out |
| **Can't settle**: "X struggling at Y" | one of your placed players with low morale, or still settling after 3 months | a nudge to visit him (aftercare already exists); if you're open to the media, −2 press standing |
| **Mercenary**: "X's camp wants a better deal" | a player with the mercenary trait and 1 year or less left on his contract | readier to move, but asks for more wages |

- About one story in three is **idle talk**: a plausible player at a plausible club with nothing behind it, and no
  effect.
- **Telling them apart:** a story about a player you know well (knowledge level 3 or better), or at a club where you
  have a contact or an active read, shows "Your read: there's something in it" or "Your read: nothing in it".
  Otherwise you don't know until you check.
- 2–4 stories a week, home league first, then your clients' leagues.

## State
- `state.unrest?: { playerId; clubId; kind; until: GameDate; real: boolean }[]`. Only true stories have effects.
  The array expires as stories end. It's optional, so older saves start with none.
- The effects live where the decisions are made: `transferFee` (the 15% drop) and the player's decision in `deals.ts`.
  AI clubs see the same discount, so a frozen-out player can be snapped up by someone else.

## Files
`systems/unrest.ts` (new: weekly scan, stories, idle talk, your read), `systems/transfers.ts` (fee), `systems/deals.ts`
(player decision), `systems/character.ts` (reveal on bust-up), `systems/press.ts` (can't-settle hit when open),
`newspaper.ts` ("Dressing room" column), `views.ts`, `gazette-screen.tsx`, player page (an "Unhappy at his club" tag
while it lasts).

## Tests
- A regular dropped below 30% of the minutes gets a frozen-out story with the fee drop and the decision bonus; both end
  after 8 weeks.
- Idle stories have no effect; "your read" appears only with knowledge level 3 or better, or a contact at the club.
- A bust-up reveals the hothead trait.
- Balance: the bot doesn't read the paper, but AI transfers do see the fee drop. Money within 5% on the three seeds.

## Done 2026-11-28
- Built as planned. Each Monday: 1–3 true stories (your unsettled signings and your clubs first) and one idle story
  for every two, across your home leagues and your clubs' leagues.
- True "frozen out", "bust-up" and "new broom" stories make the player 15% cheaper and readier to move for 8 weeks
  (+0.6 on his decision); a mercenary's "better deal" story only makes him readier (+0.5), not cheaper. A bust-up
  reveals the hothead trait. A "can't settle" story about one of yours costs 2 press if you're open.
- The mercenary's higher wage demand isn't modelled: the story says the money will talk, and the decision bonus stands
  in for it.
- Your read shows when you know the player (your own knowledge 50 or more) or the club's coach (rapport 30 or more).
  Player lists tag "Rumoured unhappy", with "true" or "idle talk" when you can tell.
- Balance: freelance unchanged on all five seeds; job 4242 and 913 unchanged, 77 $261k (its big sale drifted). Over 150
  days in one world, 40 stories (21 true) and 17 players unhappy at the end.
- Browser check: the Dressing room section listed three stories with your read on each; the pool tagged them. No console
  errors. Suite: 372 passing.
