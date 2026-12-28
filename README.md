# Don't Eat Me!

3D co-op food brawler for 1 to 4 players (made by Ibrahim Bugha) with accounts and a saved economy.

- Play: https://donteatme.onrender.com (files only, never sleeps) or https://ibrahimbugha.github.io/eat-me/
- `server.js`: Node + Postgres API (accounts, bank, unlocks, upgrades, daily reward, leaderboard)
- `public/index.html`: the game. `index.html` in the root is a copy for GitHub Pages: after editing the game, run `cp public/index.html index.html`.
- `TUNING_LOG.md`: every balance change and why. `PLAN.md`: the full plan.
- Online: one device hosts, up to 3 more join with a 4-letter code or an invite link. Any device can hold several players. Devices talk directly (WebRTC) when they can, through the server when they cannot.
- At home with no internet: double-click `PLAY AT HOME.bat` on a Windows computer with Node, then Online > Host, and scan the QR code with the other devices (same Wi-Fi, hotspot or USB tethering).

## Surprises in a normal game
Something big can walk in from wave 2 or 3 on. All numbers are in `TUNING`, every surprise has its own test in `tools/`.
- **The giant hand** (v2.4): out of the shadow, or it takes you. Friends tickle it. `test-hand.js`
- **Revenge time** (v2.3): a full bar makes every food a giant for some seconds. `test-revenge.js`
- **The food inspector** (v2.5): when he looks, do not move. `test-insp.js`
- **The lost egg** (v2.6): keep it warm, a giant chicken comes out. `test-egg.js`
- **The giant cat** (v2.7): she pushes everything off the floor. Pet her paw and she works for you. `test-cat.js`
- **Lights out** (v2.8): only their eyes are left. Stand still and they lose you, walk and they hear you. Find the green switch. `test-dark.js`
- **One long spaghetti** (v2.9): it ties the players together. Pull it tight and people trip, then it rolls them all into one ball. Alone, a meatball holds the other end. `test-spag.js`
- **Dish of the day** (v3.1): one small challenge a day, the same for everybody: a food (also one you do not own), a place and one of 8 surprises (`DAY_SPICE`), all made from the date (`dayMake`). A win gives a stamp, 7 stamps fill the card (+450 coins). A missed day costs nothing. Test: `node tools/test-day.js OUT phone|tall [ar]`.
- **Automatic sharpness** (v3.1): a phone that draws fewer than 40 pictures a second gets a less sharp picture, then no shadows (`AG`, `autoGfx`). A step that does not help is taken back. Settings: Graphics = Automatic or Low. Test: `node tools/test-gfx.js`.
- **Controls for everybody** (v3.0.1 to 3.1): a moving stick shows where the thumb goes, once in every mode (`coachStep`); the giant Chef has four lessons of his own (`chefCoach`).
- **Popcorn** (v3.0): shoot the corn in the hot pan. When it is full the room fills with popcorn, and the people eat that instead of you, get round and go home. `test-pop.js`

New version online: `sh tools/release.sh v2.7 "What is new"` (tests, saves, pushes, looks at the live page).

## Party Games (v2.1)
- **Play as the Chef**: one player is the giant Chef and hunts the others. Everyone gets a turn.
- **Super Food**: two players in one body, one runs and one shoots, and they switch every 24 seconds.
- **Escape the Restaurant**: kitchen, freezer, sewer, street, with a giant boss in each.
- All three work on one screen, online and at home. Empty seats are filled by helpers, so they also work alone.

## Newest
- v3.4 (28 Dec): **Fair together.** The escape froze when the giant of the sewer fell while the flood was running and a computer friend played along: fixed. Two players got fewer hearts than one: now +1 each in challenges, +2 in the escape, and a calmer first room (`TUNING.team`). Test: `tools/test-party.js`, difficulty: `tools/chal-bots.js`. When a frame fails on somebody's device, one plain count `eatme-err-<version>-<function>-<mode>` arrives; after 3 s of errors the pause menu opens.
- v3.3: starting chapter 2 to 5 from the menu gives a bag of upgrades (`chapBag`, `TUNING.chapKit`). Test: `tools/test-bag.js`. Measure the story: `tools/story-bots.js`.
- v3.2: birthday guest (`BD`), v3.1.1: dog day ends with the wolf (`EK.wolf`), v3.1: dish of the day and stamp card.
