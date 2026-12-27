# Don't Eat Me! - Full Plan v2

## Build order (Ibrahim chose: economy first)
- **Phase 1: Economy, balance table, enemy cap**
- Phase 2: Co-op feel (revive, shop UI, gifting)
- Phase 3: Chapters, checkpoints, tutorial
- Phase 4: Characters + upgrades + magic/thief enemies
- Phase 5: Playtest loop (gh-playtest style), Arabic review, polish
Each phase ends with: test, `node --check`, copy to root files, commit, push, one quiz question.

## Phase 1 - Economy and balance
- One `TUNING` table at the top of `public/index.html`: every number (enemy HP/speed/damage per type, spawn counts, coin rewards, prices, revive time, enemy cap). Plus `TUNING_LOG.md` listing every change with date and reason.
- Enemy cap: max **15** alive at once. Extra spawns queue and enter as others die. Big waves become waves of tougher units, not more units.
- Difficulty: steady climb inside a chapter, keeps climbing across all 5 chapters (ch5 hardest). Ramp comes from tougher types, smarter patterns, elites with traits, and only a small capped HP/speed bonus.
- Coins: flat per chapter with small growth; prices stay meaningful. Boss payouts bigger. Fixes "coins/power pile up too fast".
- Number display: abbreviate big numbers (1.2k), cap damage scaling so no silly values.
- Difficulty modes: Easy / Normal / Hard, plus auto co-op scaling (solo vs 2 players adjust enemy HP and count).
- Endless mode stays available always, on the same balance table.
- Server check: server.js economy validation updated to the new prices/rewards.

## Phase 2 - Co-op feel
**Revive (5 seconds):** hold button, big filling ring over the downed player, partner glows, heartbeat sound getting faster, screen pulse + camera shake, hearts/sparkles rising. Revive stops if the reviver is hit. On success: pop burst, half health + 3 s shield. Revive-speed upgrade shortens it.
**In-game shop UI:** big candy cards: icon, name, level pips, price, clear before -> after stat, affordable/locked states, controller and touch friendly, EN + AR.
**Gifting:** (a) pass an upgrade you own to your partner (you lose it), or (b) buy one for them, only from their own choices and at their own prices. Both inside the shop with a "for P2" toggle.

## Phase 3 - Chapters
| Ch | Place | Boss (wave 20) | New enemies | Twist |
|----|-------|----------------|-------------|-------|
| 0 | Tutorial | - | basic | "Skip tutorial" popup at start |
| 1 | Kitchen | Giant hungry chef | fast, normal, strong, heavy | none. Medium feel |
| 2 | Dining Hall | Fancy waiter | + ranged, shielded, magic (blue/green/red) | Hungry guests stand up mid-wave as extra enemies |
| 3 | Food Festival | Giant cotton candy monster | + exploder, healer | Festival bell: hit it by mistake -> enemy rush |
| 4 | Neon Rooftop | Canteen principal (giant, 3 phases: bullet patterns, charge/slam, laser sweeps, summons) | + teleporter, summoner, thieves | Thieves steal your coins |
| 5 | Giant Fridge | Giant food king | all types | No twist, pure fight |
- 5 chapters x 20 waves, each chapter is a checkpoint. Die -> restart that chapter keeping the upgrades you had at its start.
- Chapter 4 boss unlocks a new food + chapter badge; every boss unlocks a food.
- Save chapter progress per account (server + local), new achievements for chapters.

## Phase 4 - Content
**Characters:** 20 foods, totally different playstyles (own attack type, HP, speed, passive). Roles include tank, sniper, healer/support, summoner/trapper, plus small fast ones. Unlock by coins, beating a chapter boss, or achievements. Stat bars in carousel updated.
**In-run upgrades:** about 25, mix of offense, defense, utility, co-op (revive speed, gift discounts).
**New enemy kinds:**
- Small fast swarmers, **thieves** (steal coins, kill them to get coins back).
- **Magic enemies** shoot dodgeable orbs: **blue** = you shoot your friend for 5 s, **green** = you heal enemies, **red** = your controls reverse for 5 s. Start chapter 2.
- Ranged, shielded, exploder, healer, teleporter, summoner.

## Phase 5 - Playtest loop
You send notes ("wave 8 too hard", "coins too many"); I turn them into ranked fixes, change only the `TUNING` table, log in `TUNING_LOG.md`, push.
Also: ask you to review Arabic wording; remind about DB expiry 2026-12-27.

## Rules for every phase
Every new string through `tr()` with Arabic entry. Single HTML file stays. Commit and push after each phase, tell you if push fails.

## v2.2 (26 Dec 2026): a better first minute, mostly for phones
- No password form at the start any more: the game opens on the menu as a guest, "Log in" is on the name chip.
- First visit: "Play now" is the first line, one press starts the playable tutorial (burger, solo).
- Tutorial tips name only the buttons of the device in your hands, and no longer cover the player.
- Phone sideways: name left, menu right with the full height. Phone upright: camera twice as close, follows you, arrows point at hungry people outside the picture.
- Ideas for later: the same close camera for the Chef party game, a "turn the phone" picture for two players.

## v2.4 (27 Dec 2026): a giant hand, and a page that never goes offline
- From wave 2 (story: wave 3) a giant hand comes for a snack: its shadow follows somebody, get out of the shadow and it takes the hungry people instead. If it gets you: wiggle left and right, or a friend stands under it and tickles. All numbers: `TUNING.hand`. Test: `node tools/test-hand.js FOLDER [tall|phone|ar] [players]`.
- Two addresses, one repo: `donteatme.onrender.com` is only files (Render static site, folder `public`), it never sleeps and uses no server hours. Accounts and online rooms go to the old server `dont-eat-me.onrender.com`, called only by players with an account or in an online room. Test: `node tools/test-static.js`. Links for friends and phones open the address the player is on.

## v2.4.2 (27 Dec 2026): played like a new player on a phone
- Found: the shop said "press Ready" while the Ready button was hidden (under the tip on an upright phone, below the edge on a sideways phone). Now Ready is always in sight, the tip sits above the cards, and one player gets the full width.
- Top buttons, hearts and the badge message no longer wrap; the tutorial card leaves after 2 s; the loading screen has something to read.
- Check: `node tools/np-dem.js 9396 en upright 45` in the studio folder plays it like a beginner and takes a picture every 2 s.

## v2.5 (27 Dec 2026): the food inspector, DO NOT MOVE!
- He walks in (endless from wave 3, story from wave 4), writes with his back to the room (fight!), turns round, and LOOKS three times. While he looks everything stands still: music off, a clock, a light over the floor, hungry people whistle and act normal.
- Who moves is out. A player loses a heart (the very first time only a warning, never the last heart). A hungry person who sneezes or is hit by a shot that is still flying is thrown out of the kitchen. So: shoot just before he turns. Up to 7 per look.
- Nobody moved: 5 stars and coins. Numbers: `TUNING.insp`. Code: `IN`, `inHost` (host decides), `inStep` (draws, also for online guests).
- Never together with the hand, Revenge time, a boss or a robot. Bots stand still too.
- Tests: `node tools/test-insp.js <folder> [phone|tall|ar] [players]`; two phones online: `node ../../studio/tools/test-dem-insp-online.js`.
- Long words over heads are no longer cut off. The healer wears a heart instead of a cross.
