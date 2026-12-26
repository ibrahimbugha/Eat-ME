# Tuning log

Every balance change goes here: what changed, and why. All numbers live in the `TUNING` table at the top of the script in `public/index.html`.

## v2.3.1 (26 Dec 2026): bosses survive Revenge time
- bossBite 0.035 -> 0.016, and shared by the players. Before: one Revenge ate a whole boss (100% in 9 s, a mini boss even with 1 player). Now: about 33% of a boss, 54% of a mini boss, with 1, 2 or 4 players.
- Check: node tools/test-revenge-boss.js <folder> [phone] [players]

## 2026-12-26: v2.3 "Revenge time"
- New `TUNING.revenge`: the bar is full after 15 people (7 in the first story chapter), then x1.18 more each time, at most 34. Giants are x2.7 for 9 seconds, x1.5 speed. In bot games it came about every 50 seconds with 1 and 4 players. A boss only loses 3.5% health per bite.
- People who stand against a fridge or a table for half a second now walk around it. Reason: before, one person could stay there for ever and the wave never ended (5 of 12 bot games on the old version, 1 of 24 now).

## 2026-11-27: Plan v2, phase 1 (economy and balance)
- `enemyCap` 15: at most 15 hungry people alive at once (was 42). The rest wait in line. Reason: big waves were a messy blob.
- `waveMaxUnits` 26: waves bigger than this turn the extra units into **gold elites** (x2.4 HP, x1.12 speed, x3 coins). Reason: later waves get tougher, not just bigger.
- Elites also appear by chance from wave 6 (2.5% per wave, max 22%).
- Wave size: `4 + 1.9 x wave` (was `4 + 2.3 x wave`).
- HP ramp: `+8%` per wave, capped at x2.5 (was `+12%`, no cap). Speed ramp `+1.8%`, capped at x1.32 (was x1.7).
- Combo coin bonus: +1x every 10 kills, max x3 (was +1x every 8 kills with no cap). Reason: coins piled up too fast.
- Coins grow 6% per stage. Flawless bonus `10 + 2 x wave`.
- Damage multiplier capped at x9 so numbers never get silly. Big numbers show as `1.2k`.
- Difficulty: Easy (HP x0.72, count x0.85, coins x0.85), Normal, Hard (HP x1.4, count x1.15, coins x1.3, boss x1.35).
- Solo: enemy HP x0.85 and count x0.65.
- Revive: 5 seconds standing next to your partner (was 2.2 s), interrupted if the reviver gets bitten. Revived player gets half bites and a 3 s shield bubble.
- New enemies: **mage** from wave 7 (red / green / blue magic orbs), **thief** from wave 13 (steals 25% of your coins, kill it to get them back).
- Server: run coin cap raised to `wave x 210 + 300` because of Hard mode and the new upgrades.

## Permanent upgrades (20)
Price = base x (1 + 0.6 x level). Same list in `server.js` (`PERMS`) and `public/index.html` (`PERM_INFO`).

## 2026-11-28: Plan v2, phase 3 (chapters)
- Story is now a tutorial + 5 chapters of 20 waves. Mini boss at wave 10, chapter boss at wave 20.
- `chapterStep` 5: each chapter counts as 5 waves harder than the last (chapter 5 wave 20 = difficulty of wave 40, still capped).
- Wave size adds `+2 x chapter`. Extra elites per wave capped at 12 (`eliteMaxExtra`).
- Story boss HP: base x (2.2 + 0.15 per chapter). Mini bosses x0.5.
- Stars: 3 = no one eaten and 5 bites or less, 2 = eaten at most once and 15 bites or less, 1 = cleared.
- Beating chapters 1-5 unlocks Frank, Tito, Coco, Eggbert and Cleo for free, plus 200 coins.

## 2026-11-28 - Super mixes, heart gift, magnet solo-only
- `mix.dist` 2.6 / `mix.charge` 1.5s / `mix.cd` 25s: stand that close to your partner for 1.5 s and you fire a SUPER MIX, then it waits 25 s. Reason: Ibrahim wants co-op to feel unique.
- Named mixes: Donut+Ice Cream (Frozen Donut Quake), Burger+Hot Dog (BBQ Party), Pizza+Taco (Fiesta Spin), Egg+Ramen (Egg Noodle Bomb), Cupcake+Ice Cream (Sundae Party), Chili+Sushi (Spicy Sushi Storm). Any other pair = Food Fusion.
- `heartGift` 50: in 2-player, the Coin Magnet shop slot becomes "Give a Heart" (50 coins = +1 heart for your partner).
- Coin magnet upgrades (shop + Magnet Pocket) now only work in single player. Reason: in co-op one player's magnet stole all the coins (same problem Nom Nom Apocalypse reviewers hated).

## 2026-11-28 (b) - 25 foods, super stacks, 40 mixes, MEGA MIX, faster loading
- `stack.max` 5, `stack.gap` 1s, `stack.hitCharge` 0.07s per hit, `stack.hold` 2s: supers stack up to 5; hold super at 5 = SUPER SUPER.
- `mix.dist` 3.4, `mix.window` 0.8s: stand close, both press super within 0.8s = mix. No timer, it costs 1 super each.
- `mega.time` 10s, `mega.speed` 7.5, `mega.turn` 1.6: giant robot when both have 5 and both hold.
- 13 new foods with prices 250-600 (Broccoli 600). Coconut has +1 max heart.
- Loading: server gzips the page (254KB -> 84KB), service worker opens the game from cache, profile opens from the last saved copy while the server wakes up.

## 2026-11-28 (c) - Wave shop: 8 -> 24 items
- New: Toothpick Shots (+1 pierce, 40), Big Portions (+12% size, 26), Long Throw (+15% range, 20), Extra Helping (12% bonus shot, 34), Sugar Rush (hits charge super +40%, 30), Spare Super (+1 stack now, 45 then +50% each), Butter Slide (-12% roll cd, 16), Hot Sauce Skin (burn around when bitten, 30), Lunch Bubble (blocks first bite each wave, 90), Snack Break (heal every 28/22/16/10 kills, 55), Tip Jar (+10% coins, 24), Popping Shots (7% explode, 32), Brain Freeze (8% slow, 22), Sharp Knife (+25% crit dmg, 28), Slippery Sauce (5% dodge, 36), Crispy Coat (+0.3s safe time, 26).
- Shop grid scrolls when it does not fit the screen. Reason: Ibrahim wants many more shop choices.

## 2026-11-28 (d) - Chef's Special slot
- A gold card at the top of the wave shop. Every time the shop opens each player gets a random special (2 players never get the same one). It works for the next wave only.
- Price: (35 + 6 x wave) coins, minus Coupon Book.
- Specials: Golden Plate (2x coins), Giant Bites (giant shots), Volcano Pepper (2x damage + speed), Bubble Wrap (blocks 3 bites), Super Fridge (supers charge 3x), Rocket Shoes (run/shoot faster), Sous Chef (helper fights all wave), Frosty Kitchen (enemies come in slowed), Lucky Spoon (50% crits), Full Pot (5 supers + full hearts).

## 2026-11-28 (e) - Game feel and UI polish
- Fixed: particles, rings and damage numbers never disappeared (name clash), which also slowly made the game heavier.
- Hits: enemies squash and flash white, +35% knockback, crit "ding". Defeats: knocked flat on the floor, crumbs, vanish in 0.55s (boss 1.1s). Small camera kick on kills.
- Sounds: punchier hit, kill, super and boom.
- Movement: snappier (accel 14 -> 24), squash/stretch when starting, stopping, rolling, landing and dashing.
- Enemies come in through 6 swinging kitchen doors (85% of spawns). Health bars on elites and big enemies once hurt.
- Cut-in banner for mixes, SUPER SUPER and MEGA MIX.
- Damage numbers smaller, can be turned off in Settings.
- UI: bouncier cartoon buttons, glossy HUD cards, shop as a food counter (plates + paper price tags), game over as a diner receipt.

## 2026-11-28 (f) - Playtest balance pack (co-op Normal, ch1-2 too easy)
| Note | Number | Old -> New |
|---|---|---|
| Bosses too easy | storyBossMul / storyBossGrow | 2.2 / .15 -> 4.4 / .3 (x2 HP) |
| Mini boss | miniHpMul | .5 -> .375 (x1.5 HP overall) |
| Enemies die fast in later chapters | chapHp (new, per chapter) | 1 -> 1 / 1.5 / 1.9 / 2.3 / 2.7 |
| Enemies not scary | chapSp (new) | +6% speed per chapter after 1 |
| Waves too short | groups (new) | 1 group -> 2 (w1-4), 3 (w5-9), 4 (w10+); each group = 70% of the old wave; next group comes at 2 left or after 10 s |
| Too many coins | waveCoinK (new) | coins per enemy scaled so a wave pays about 90% of before |
| Too many coins later | chapCoin (new) | 1 / .75 / .6 / .5 / .45 per chapter |
| Shop prices | chapPrice (new) | +10% per chapter after 1 |
| Shop too often | shopEveryAfter10 | every wave -> after wave 10 only waves 13, 16, 19 |
| Big upgrade jumps | Spicy Sauce / Quick Hands | +20% / +15% per level (max 8) -> +10% / +8% (max 12), base 22 -> 20 |
| Super too fast | stack.cdMul / hitCharge | 1 / .07 -> 3.5 / .03 (about 30 s per super) |
| Characters cheap | PRICE (client + server) | 150-600 -> 500 ... 10000 curve |
