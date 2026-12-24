# Don't Eat Me!

3D co-op food brawler for 1 to 4 players (made by Ibrahim Bugha) with accounts and a saved economy.

- Play: https://dont-eat-me.onrender.com (server version) or https://ibrahimbugha.github.io/eat-me/
- `server.js`: Node + Postgres API (accounts, bank, unlocks, upgrades, daily reward, leaderboard)
- `public/index.html`: the game. `index.html` in the root is a copy for GitHub Pages: after editing the game, run `cp public/index.html index.html`.
- `TUNING_LOG.md`: every balance change and why. `PLAN.md`: the full plan.
- Online: one device hosts, up to 3 more join with a 4-letter code or an invite link. Any device can hold several players. Devices talk directly (WebRTC) when they can, through the server when they cannot.
- At home with no internet: double-click `PLAY AT HOME.bat` on a Windows computer with Node, then Online > Host, and scan the QR code with the other devices (same Wi-Fi, hotspot or USB tethering).
