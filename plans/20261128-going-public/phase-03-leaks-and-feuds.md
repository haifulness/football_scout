# Phase 3: leaks and the media war

## Leaks
- While you're open, a player you're actively chasing (a hunt or a deal in talks) can leak: about 8% a week, more
  with a bigger fee. It runs in the rumours column with your name on it.
- A leak lets a rival join the chase if he has a client who needs the position (the same pursuit code the rivals
  already use), and the selling club asks 5% more.
- Quiet careers never leak.

## Feuds
- When you hit back at a rival (phase 2) or he calls you out twice in a month, a feud starts and runs until the season
  ends or you make peace (a button on the rival's page, −2 press).
- During a feud:
  - he speaks about you every issue, and you can answer each time (no comment, rise above, hit back);
  - his rumours are more likely (0.2 → 0.35 a month);
  - the season head-to-head counts double (win +6 reputation, lose −4).

## Stories that aren't true
- The nemesis's smears today are only news to you. While you're open they also run in the paper ("Sources say X's
  players don't last"), and you get a third answer: **Deny it** (+2 press, and the club's coach hears your side:
  the smear drops to 5, as if you'd met him). Meeting the coach still works.

## Gossip
A small weekly column, flavour only, drawn from what you did: dinner with a president you met, a long trip abroad,
a month without a signing, a new office. No effects.

## Files
`systems/press.ts`, `systems/rivals.ts` (a leak starts a pursuit), `systems/nemesis.ts` (feud odds, double stakes,
smear stories, deny), `systems/deals.ts` (asking price after a leak), `newspaper.ts` (gossip, leaks), `views.ts`,
`index.ts` (`makePeace`), `rivals-screen.tsx`, `gazette-screen.tsx`.

## Tests
- Quiet: no leaks, feuds or printed smears.
- A leak can start a rival pursuit and raises the asking price; feuds double the head-to-head and end on 1 July or on
  peace; deny clears the smear to 5.
- Balance: open with no comment stays within 5% of quiet.

## Done 2026-11-28
- **Leaks:** only deals in talks leak (hunts don't), about 8–16% a week by fee, once per deal, one a week at most.
  A leak puts 5% on the asking price and can send a freelance rival whose client needs the position after the
  player, with a head start.
- **Feuds:** start when you hit back at a rival, or when one jabs at you twice within 30 days. A feud lasts until the
  season ends, and always at least 60 days. During it he has a go at you most weeks (each jab can bring a question).
  If he's your nemesis, his rumours come more often (35% a month instead of 20%) and the head-to-head counts
  double. "Make peace" on the press card ends it for −2 press.
- **Printed rumours:** the nemesis's smear also runs in the paper (−2 press) with a "Deny it" answer (+2 press; the
  smear drops to 5, as if you'd met the coach).
- **Gossip:** up to two flavour lines in "You in the papers": dinner with a president you met this week, being
  abroad, six weeks without a signing.
- Browser check: a staged feud showed the banner with "Make peace" and the rival question; the Touchline showed the
  jab and a gossip line. No console errors. Suite: 370 passing.
