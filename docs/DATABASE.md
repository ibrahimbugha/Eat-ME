# Where the accounts live

Since 26 December 2026 the accounts are in the free Supabase project `dont-eat-me` (Frankfurt), table `users`. The old Render database ended on 27 December 2026.

- `server.js` (`webStore`) asks the Supabase function `accounts` (`supabase/functions/accounts/index.ts`). There is no database password anywhere.
- Every request is signed with an Ed25519 key that the server makes from its own `JWT_SECRET`. The function knows only the public half (`PUBLIC_KEY`, the same text as `/api/key` of the live game).
- **If `JWT_SECRET` ever changes:** open `/api/key` and put the new text into the function, or nobody can log in.
- The function does six things (count, byName, get, create, put, top) and one import that works only while the table is empty.
- Two changes at the same moment: `ver` counts up with every save, the slower one tries again.
- Old way, still possible: set `NEON_URL` in Render to a Postgres address, then the server uses that directly.
- A free Supabase project falls asleep after about a week without use. The game asks it at every start and at every login; Claude's daily upload routine also opens the leaderboard once a day.
- Test: `node tools/test-accounts.js` (see the first lines of that file).
