# Plan from Ibrahim's notebook (2026-11-29)

Notes came by voice, then 20 questions. Build in this order and push after every task.

## T1 Combat feel (FIRST)
1. **Magic Waiter**: 2x health (4 -> 8), casts more often, orbs fly a bit faster.
2. **Blue orb, 2+ players**: for 4 s the hit player auto-aims and auto-shoots the nearest friend. Each shot does half damage.
   **Blue orb, solo**: for 4 s your shots pass through enemies (they miss).
3. **Head icons** above each player:
   - Super icon: yellow when a super is full, number = how many are full (2, 3...). Turns BLUE when you stand near a partner who also has a super. Blue only shows a mix is possible: you can still fire a solo super.
   - Magic orbs (red/green/blue), with a shrinking timer ring.
   - Bad effects (slowed, frozen, stunned, burning...).
   - Good buffs (Volcano Pepper, Rocket Shoes, shield, rage...).
4. **Supers**: a big full-width cut-in (character face + super name) replaces the small banner. Every super blast also gets bigger particles and explosions.
5. **Power-ups**: a glowing bouncing box with an icon, a light beam to the sky, a sparkle sound when it drops, blinks before it disappears.
6. **New power-ups**: Giant mode (huge for 6 s, stomp enemies), Magnet (pulls every coin), Clone (a copy fights for 8 s), Rage pepper (fire trail for 6 s).

## T2 Vending machine + shop UI
- One random spin costs about 40% of a food's price. Expensive foods are the jackpot.
- Getting a food you already own turns it into XP for that food.
- Prizes: foods (main), a rare coin jackpot (3x the spin price), permanent upgrade tokens. Hats and skins come LATER as their own system.
- Server-authoritative: the server rolls the prize (new /api/vend).
- Shop UI redesign: less plain (color, item art), less crowded, and it should be easy to see what is good (clear stats and comparisons).

## T3 Look
- Each chapter gets its own palette for the arena AND the UI (Kitchen warm, Fridge icy, Rooftop neon...).
- Enemy types get clearly different colors.

## T4 Characters (Ibrahim describes his ideas + I suggest more, he picks)

## T5 Unique chapters
- Each chapter gets arena hazards, 2-3 enemy types of its own, and its own music and colors.

## T6 Challenges
- Keep the 4 planned: Cheese vs mice, Honey vs bears, Carrot vs rabbits, Popcorn in a cinema. Each has its own goal. Cheese, honey and carrot are new characters you unlock by winning them.

## T7 Controls
- Keyboard + mouse (new): WASD to move, the mouse aims, auto-fire, click = super.
- Test every device mixed in one game: P1 keyboard+mouse, P2 PS4 pad, P3 phone pad, P4 touch.

## T8 Excitement
- Daily missions: easy ones give coins, hard ones give bigger rewards.
- Combo streak rewards: a high combo spawns a power-up box or a mini super.

## Later
- Online play polish (not the main target now).
- Hats and skins in the vending machine.
- Neon DB move: still waiting on NEON_URL in Render. The Render DB expires 2026-12-27.
