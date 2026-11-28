# Phase 2: press questions

## The question
After a big moment (a signing over $1m, a hit, a flop, a client lost, a steal by a rival, a season won or lost), a
reporter may ask you for a comment: at most one a week, answered within 5 days. It arrives in the inbox and on the
Career screen. Unanswered counts as "no comment".

## Three answers, effects on the buttons
| Moment | Answer | Effect |
|---|---|---|
| Signing | **Talk him up** | +3 press now; if he becomes a hit +3 more, if a flop −6 instead of −4 |
| | **Credit the club** | +2 rapport with the coach, +1 press |
| | **No comment** | nothing |
| Flop | **Back him** | −1 press now; if he turns it round (a later hit) +5 |
| | **Admit it** | +2 press, −1 reputation |
| | **Blame the coach** | +1 press, −8 rapport with that coach |
| A rival's steal or jab | **Rise above it** | +2 press |
| | **Hit back** | +1 press; the rival answers in the next issue (sets up a feud in phase 3) |
| | **No comment** | nothing |
| Client lost / season lost | **Own it** | +2 press |
| | **Point at the rival** | +1 press, rival's next jab doubled |

## In the paper
Your answer is quoted under your name in the next issue's "You in the papers" section, with the reporter's byline.

## Files
`systems/press.ts` (questions, answers, stakes on a player), `placement-stories.ts` (settle the stake on a verdict),
`views.ts`, `index.ts` (`answerPress`), a `PressQuestionCard` component, `career-screen.tsx`, `inbox-screen.tsx`,
`newspaper.ts`.

## Tests
- At most one question a week; expiry counts as no comment.
- Talking a player up settles on his verdict both ways; blaming the coach costs that coach's rapport.
- Balance: the bot answers no comment; money within 5% of quiet.

## Done 2026-11-28
- Built as planned. A question follows a big signing, a flop, a rival's jab (undercutting, a taken chase) or a
  setback (a client lost, a season lost to your nemesis): at most one a week, 5 days to answer, and it arrives as an
  inbox item (so play-on stops). It's answered on the Career screen's press card, each button showing its effect.
- Talking a player up and backing him after a flop are stored on the placement and settled at his next hit or flop
  verdict (talked up: +3 on a hit, −2 on a flop; backed: +5 if he becomes a hit).
- "Hit back" records the rival's reply at once and logs the exchange for the feuds in phase 3. "Point at the rival"
  doubles his next jab.
- A setback question is only asked when there's a rival to point at.
- The bot keeps quiet, so balance is unchanged. Browser check: a staged signing question showed three answers with
  their effects, and "Talk him up" quoted you in the paper (press +2 → +5). No console errors. Suite: 367 passing.
