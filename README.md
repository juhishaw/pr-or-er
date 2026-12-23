# PR or ER

A browser game about deadlifting between espressos. Hold to pull, let go in the striped zone, add 10 kg, repeat until you crash. It all happens in one gym you can walk around: a lifting floor, a coffee and juice bar, lockers and a spa. Send the link to a friend. Loser buys the coffee.

**Play it: [pr-or-er.vercel.app](https://pr-or-er.vercel.app)**

React 19, TypeScript, Vite, Canvas 2D, Tailwind CSS 4 and Zustand. All art and sound is generated in code: there are no image or audio files apart from the link preview picture, and that is drawn by the game too.

## Run it

Needs Node 22.12 or newer.

```bash
nvm use
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm test` | Tests for the rules, links, rivalries, walking, the stage line, duels and replies |
| `npm run build` | Type-check and build to `dist/` |
| `npm run og` | Redraw `public/og.png` after a rebrand |
| `npx tsx scripts/gym.ts out.png` | Picture of the whole floor plan, for checking layout changes |
| `npx tsx scripts/poses.ts out.png` | Contact sheet of poses and outfits, for checking art changes |

## Deploy to Vercel

1. Push this folder to a GitHub repository.
2. In Vercel, choose **Add New > Project** and import it. The settings come from `vercel.json`.
3. Deploy. No environment variables are needed.

| Variable | Needed? | What it does |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Optional | Turns on shared leaderboards and the live friends' table |
| `VITE_SUPABASE_ANON_KEY` | Optional | The publishable (anon) key. Never use the secret key: everything starting with `VITE_` is public |
| `VITE_OLLAMA_MODEL` | Local only | Which Ollama model speaks for people in the gym. Has no effect once deployed |
| `SITE_URL` | Optional | Address used for the preview picture. Defaults to your Vercel production domain |

Challenge links look like `/c?d=...`. On Vercel, `api/challenge.js` adds the friend's name to the page title so WhatsApp shows "Juhi lifted 140kg at Focus Corner. Your turn." If that function fails, it redirects to the normal page and the link still works. On any other static host, send unknown paths to `index.html`; you only lose the personal preview.

## Turn on online play

Without this, everything still works on one device: house lifters fill the boards, challenge links carry their own data, and the Crowd Stage runs with made-up regulars. Scores travel in links: opening a friend's link puts their score on your leaderboard, and your rematch link puts yours on theirs.

1. Create a free project at [supabase.com](https://supabase.com).
2. Open the SQL editor, paste in `supabase/schema.sql`, and run it.
3. In **Realtime > Settings**, allow public access to channels. The friends' table uses public channels.
4. Copy the project URL and publishable key into Vercel's environment variables (or `.env.local` for development).
5. Redeploy.

This adds shared platform, daily and team boards, and a friends' table that works between phones.

**Scores are on the honour system.** Players have no accounts, so somebody technical could post a fake score or edit a link. The link signature only stops casual editing. Add sign-in and server-side checks before offering real prizes.

## People in the gym

Tap anyone, or pick them from the "Walk to" list, to talk, challenge them to a duel, buy them a coffee or ask for a spot. They remember how you treat them. Roast someone too often and they come and call you out. While a regular is on the Crowd Stage you can cheer, boo or throw chalk, which changes their odds.

**Replies.** Common topics get an instant built-in answer. For anything else the game asks [Ollama](https://ollama.com), if it is running on the same computer:

```bash
ollama pull qwen2.5:3b
```

The model needs about 2 GB of memory. It loads when you open a chat, and the built-in replies cover until it is ready. Requests go through the dev server, so nothing you type leaves your computer. **A deployed copy never uses Ollama**, so visitors get only the built-in replies. Friends from challenge links are real people, so the AI never speaks for them.

## The gym has a life of its own

- **It follows your clock.** Morning, day, evening and night change the light, the windows, what people say and who is in. Fairy lights go up around Diwali and New Year, and it rains outside from July to September.
- **Small surprises.** Now and then the power goes out, the gym cat takes a nap on a platform, somebody's mom calls on speaker or Shalu ji asks for the fees.
- **Everyone has a story.** Each has three parts, and one part a day. The person's panel says what the next part needs: a talk, a coffee or a duel.
- **Music.** The note button plays three original songs, then turns off. They are written for this game as note patterns and played by the same synth as the other sounds. The music gets quieter while you lift, so you can still hear the meter.

## Change things

**Change the songs, stories and hours.** Songs are in [`src/audio/music.ts`](src/audio/music.ts), stories in [`src/data/stories.ts`](src/data/stories.ts), opening hours and festival dates in [`src/game/clock.ts`](src/game/clock.ts) (Diwali is listed up to 2030) and surprises in [`src/gym/surprises.ts`](src/gym/surprises.ts).

**Change who people are.** Personalities, best lifts and the built-in replies are in [`src/data/people.ts`](src/data/people.ts). Odds in duels are in `src/gym/duel.ts`, and moods and prices in `src/game/people.ts`.

**Change a platform.** Edit `BARS` in [`src/data/bars.ts`](src/data/bars.ts). `speed`, `room` and `drift` set its personality. Entries with a `season` share one spot and must not overlap. A new permanent platform also needs a place in `src/gym/layout.ts`.

**Change the drinks.** The menu at the bar is in [`src/data/drinks.ts`](src/data/drinks.ts).

**Change the floor plan.** Rooms, walls, furniture and the places you can use are in [`src/gym/layout.ts`](src/gym/layout.ts). A test checks that every one of them can be reached on foot.

**Difficulty.** All of it is in `makeLift` in [`src/game/lift.ts`](src/game/lift.ts): sweet spot size, meter speed, wander, tiredness and how often the cat appears. A test checks that every weight on every platform can still be won.

**Jokes.** Captions, crash lines, stickers, crowd shouts and comebacks are in [`src/data/captions.ts`](src/data/captions.ts). Old links store a sticker's position, so add new ones at the end.

**Outfits, chalk, table items, prices.** [`src/data/cosmetics.ts`](src/data/cosmetics.ts). Add to the end of a list here too.

**Colours and fonts.** Tokens at the top of [`src/index.css`](src/index.css). The name is in [`src/brand.ts`](src/brand.ts) and `index.html`. The scene and share card have their own colours in `src/scene/draw.ts` and `src/share/media.ts`.

## How it works

```
shared/codec.js   Challenge link format, used by the game and the Vercel function
api/              The WhatsApp preview function
src/data/         Platforms, jokes, outfits, badges
src/game/         Rules. Pure functions, tested, no React
src/gym/          The walkable gym: floor plan, walking, regulars, stage line, duels, chat, surprises
src/scene/        Drawing and animation of a lift
src/share/        Links, rivalries, score cards, GIFs
src/online/       Optional Supabase layer and its local fallbacks
src/store/        Saved profile
src/ui/           Screens
```

Decisions worth explaining:

- **A lift is a function of time.** Nothing is stepped frame by frame, so the meter behaves the same at 30 and 120 fps, and a release is judged at the moment of the input event.
- **The scene is a function of state.** `drawScene(ctx, w, h, scene)` draws the game, the ghost, the score card, the preview picture and the GIF. A replay stores three seconds of scene data, not pixels, and redraws it in story shape.
- **The animation does not know the rules.** `Stage` is told "hold" and "finish like this". The friends' table uses that to replay another player's lift.
- **The friends' table has no host.** Fewest turns lifts next, then whoever sat down first. Every phone works that out alone and gets the same answer, so nobody leaving can break the queue.
- **Rivalries need no server.** Each link carries the sender's view of the score and an id. The view with more games played wins, and each link counts once.
- **The daily is worked out from the date** in Indian time, so everyone gets the same platform, weights and sweet spots.

The view is front-on instead of side-on, because from the side you would see one plate and no bend in the bar.

## Accessibility

- Walk with the arrow keys or WASD, or pick a place or person from the "Walk to" list. Lift with Space or Enter. A "tap to lift" setting removes the need to hold.
- The sweet spot is striped and outlined, so it does not depend on colour.
- A rising hum follows the meter and a tick marks the sweet spot.
- Results are announced to screen readers.
- Reduced motion follows the system setting, or can be set in the locker. It removes shake and slow motion, and keeps the sweet spot still.
- Automated axe checks for WCAG 2.2 A and AA found no violations on the main screens. It has not been tested with real screen reader users, and the timing itself is still a visual and audio challenge.

## Trash talk

Players can type their own, in the gym, at a friends' table and on challenge links. It is capped at 60 characters and always shown as plain text, but there is no word filter. It only reaches people you send a link to or share a table with.

## Not built yet

Cafe QR-code discounts and client-branded bars.
