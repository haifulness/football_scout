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
