# Going public: the press and your rivals' mouths

**Status:** done 2026-11-28 (all four phases). The three decisions took the defaults: press questions with their effects on the buttons, "breaking the price" as a signing under 75% of value or a taken chase, and personal life as flavour only.

## Idea
You can now choose to be open to the media. Once you are, the press writes about you, asks you questions after big
moments, leaks what you're working on, and gives your rivals a platform: they congratulate you, pressure you, blame you
for undercutting and for breaking the circuit's unwritten rules, tell stories about you that aren't true, and criticise
your eye after a flop. Staying quiet keeps today's game.

## What exists already (build on it, don't duplicate it)
- **The Touchline** (`systems/newspaper.ts`): a weekly paper derived from the world, with front page, rumours, a coach
  interview, a pundit and a signings corner. It never mentions you by name.
- **The nemesis** (`systems/nemesis.ts`): one rival who rises with you, a season head-to-head, and smears that cost 10
  standing at one club until you meet the coach.
- **Rival agencies** (`systems/rival-agencies.ts`): poach staff and brokered deals.
- Hit and flop verdicts (`placement-stories.ts`), steals and clients taken (`nemesisScored`), client drops
  (`client-review.ts`): the real events the press will react to.

## Rules for the design
- Every story comes from something that actually happened. Nothing random about you that you can't trace.
- One visible number: **press standing** (hostile, cool, neutral, warm, darling), with its reasons listed like club
  standing. No hidden scores (the reason dilemmas were cut).
- Any choice shows its effect on the button.
- Quiet is a real option: no press means no leaks and no rival platform, but also no press boost.
- No schema bump: one optional `scout.press` field; older saves start quiet.

## Phases
1. [Going public](phase-01-going-public.md): the switch, press standing, and a "You in the papers" section where rivals
   and pundits talk about you.
2. [Press questions](phase-02-press-questions.md): a reporter's question after a big moment, three answers, quoted in
   the next issue. Talking a player up stakes your name on him.
3. [Leaks and the media war](phase-03-leaks-and-feuds.md): your targets leak, a rival who calls you out can start a
   feud, his false stories run in print and you can deny them, and a gossip column.
4. [Dressing-room rumours](phase-04-dressing-room.md): the paper reports trouble among clubs, coaches and players (a
   player frozen out, a bust-up, a board doubting its coach, a signing who can't settle). True stories are leads,
   such as a cheaper player who is readier to move. Idle ones aren't, and your knowledge tells them apart. This runs
   for everyone, open or quiet. It doesn't depend on phases 1–3, so it could go first.

## Decisions for you
1. **Press questions as choices.** Phase 2 brings back a choice card, which is close to what dilemmas were. The
   difference: effects are shown on the buttons and land on press standing, not a hidden score. Keep it, or make the
   press read-only?
2. **"Breaking the price."** You don't set your own fee today, so there's no price to break. Proposal: rivals call it
   undercutting when you land a player for well under his value, or take a client from them. The alternative is a fee
   setting (charge less than the circuit to win clients), which is a bigger feature.
3. **Personal life.** Proposal: flavour only, drawn from what you did (dinner with a president you met, a long trip
   abroad, a quiet month). No effects on the game.

## Acceptance
- A quiet career plays exactly as today (same balance numbers on seeds 4242, 77 and 913 in both modes).
- An open career's money stays within 5% of quiet on those seeds when the bot answers "no comment".
- Each phase ships with tests, a browser check on a staged save, and its own commit.
