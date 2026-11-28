# Playtest plan: 2026-11-28 (co-op, Normal, controller, Chapters 1-2 + start of 3)

## What Ibrahim said (sorted)
**Balance:** bosses too easy (too little HP) · Chapter 2 too easy (enemies die fast, player too strong, enemies not scary) · waves too short · too many coins later on · super charges too fast · characters too cheap and priced the same · damage and fire-rate jumps too big.
**Fixes/UI:** mid-fight shop buggy (scroll jumps, too many buttons) · shots look the same colour as the floor · Chapter 1 room too shiny.
**New:** new-enemies screen · character unlock reveal · new upgrades every chapter · themed Challenges mode · 4-player local co-op with phones as controllers · several accounts on one device.

## Tasks (in order, push after each)

### T1. Balance pack (P0)
| Note | Change |
|---|---|
| Bosses too easy | All 8 bosses ×2 HP; wave-10 mini boss ×1.5 |
| Ch2+ too easy | Enemy HP multiplier per chapter: 1.0 / 1.5 / 1.9 / 2.3 / 2.7; enemy speed +6% per chapter |
| Waves too short (aim 60-90 s) | Each wave spawns in 3-4 groups; the next group comes when the last is mostly dead or after a timer |
| Too many coins | Coins per chapter ×1.0 / .75 / .6 / .5 / .45, and shop prices grow per chapter |
| Shop too often | Shop after every wave up to 10, then waves 13, 16, 19 only |
| Upgrade jumps | Damage +20% → +10%, fire rate +15% → +8% (max levels raised so the top stays reachable) |
| Super too fast | One super stack ≈ 30 s of fighting |
| Characters cheap | Prices on a curve from 500 → 10000 coins |
Every change goes into `docs/BALANCE_LOG.md` (old → new) so it can be undone.

### T2. Mid-fight shop rework (P0)
- 6 cards, no scrolling: 3 always there (Damage, Fire rate, Full heal) + 3 random, new each time the shop opens.
- Co-op: split screen, each player has their own 6 cards on their half (2-4 players).
- Fewer buttons: move, buy, ready. Nothing else.

### T3. Visuals (P1)
- Shots: bright colours + glow, readable on every floor.
- Rooms: matte floors and walls, less shine; Chapter 1 kitchen toned down.

### T4. New-enemies screen (P1)
- At the start of every chapter: spinning 3D model, name, what it does, how to beat it.
- Shows every time; press △ (Y / keyboard key / tap) to skip.

### T5. New upgrades every chapter (P1)
- In-run shop: each chapter adds new random items to the pool.
- Permanent upgrades: each finished chapter unlocks new ones.

### T6. Character unlock reveal (P1)
- Spotlight + confetti + spin-in with her name, her power and style.
- Combo list: every partner shown, unowned ones greyed out.
- A "Try her now" button.

### T7. Several accounts on one device (P1)
- Log in more than one account on the same device.
- When starting a game, each player slot picks who is playing: an account or a Guest (guest coins are not saved).

### T8. Phones as controllers (research first)
- Phones act as **local** players (same as a controller plugged into the PC), not online players.
- Join by QR code / short code on the big screen. Phone screen: stick + buttons (shoot, roll, power, super), vibrates when bitten.
- Research: WebRTC data channel (direct over Wi-Fi, low lag) with our server only for the handshake, and a WebSocket relay through the server as fallback. Measure lag from Syria before building.
- Works in Story, Challenges, Endless and online rooms.

### T9. 4-player local co-op
- Up to 4 players, any mix: controllers, 2 on the keyboard, phones, touch.
- Setting: split screen or full arena camera (for 2, 3 or 4 players).
- More players = more enemies and more HP; bosses stay hard.
- Mixes: any 2 players can pair up, plus a 4-player MEGA when all 4 press super.
- Coins: each player keeps their own. P3/P4 can pick anything the host unlocked.

### T10. Challenges mode (6 challenges)
New "Challenges" button on the title screen. Each one locks your food, has its own goal and arena, works solo or co-op (partner picks any food) and rewards coins + a badge; some unlock a character.
| Challenge | You are | Enemies | Goal (draft) | Unlocks |
|---|---|---|---|---|
| Jungle Snack | Banana Bana | monkeys, chimpanzees | survive 3 min, Gorilla boss at the end | — |
| Deep Sea | Maki Max (sushi) | fish swarms, sharks (underwater, slower moves) | reach the surface: survive 4 waves + Giant Shark | — |
| Mouse Maze | Cheese (new) | mice | survive until the cat comes | Cheese |
| Bear Forest | Honey (new) | bears | protect 3 beehives | Honey |
| Rabbit Garden | Carrot (new) | rabbits from holes | defeat 100 rabbits | Carrot |
| Movie Night | Popcorn Poppy | movie fans | survive until the movie ends | — |

### Ops
- The free Render DB expires 2026-12-27: move it to Neon before then (still open).
- Arabic: every new string goes through `tr()` with an Arabic entry.
