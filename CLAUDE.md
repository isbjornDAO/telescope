# Telescope

One product, called Telescope: climate solutions to read about, talk about and
build. The site in this folder now carries the magazine's stories. `engine/` is
the original standalone magazine (Rust), kept as the source of its map and art.

Tabs: **Stories**, **Community**, **Build**, **TV**, **Shop**. The logo goes to Home. Signed-in people skip Home and land in Community.

Community (`/community`) is one page and the heart of the site: people's posts and
teams' news and trips share one stream, and everything opens, reacts and gets
answered in place. `?board=`, `?team=` and `?about=` filter it. News never sends
people away: it is talked about here, with the source as a small link. Each topic is a
**category**: you pick one to post and tap one to filter. Verified people look
clearly different from everyone else.
`/community?view=events` is every event, trip and world day, by month.
`/community/vote` holds the open question and the treasury’s books.

Build is the engine. Build’s submenu is Projects · Tournaments ·
Research (locked, not a link) (routes stay `/research`, `/projects`, `/tournaments`). A
project enters a tournament only with a recent result and a link that proves it;
an admin checks it, then people vote. No judges’ points.

When asked to refine, fix and cut. Do not add.

Home is one screen: the bear, the Earth, two buttons and the footer, with nothing to scroll to on a phone or a computer (`.home-screen` in `look.css` measures everything from the height). Nothing goes below it. Community is where you land to talk — no
onboarding, no preamble before posting. Picking a category is the one step, and Bear asked for it. If a change adds a step before someone
can post or enter, it is the wrong change.

Read `docs/design-brief.md` before you change how anything looks or reads, and
check against it before you finish.

Background on the tournament rules lives in `docs/`. Read it when you touch
scoring or voting; you do not need it for anything else.

## Stack

- Next.js 14 app router, TypeScript, Tailwind, shadcn/ui (`src/components/ui`).
- Prisma + MongoDB (`prisma/schema.prisma`). Schema changes: `npx prisma db push`, then `npx prisma generate`.
- Sign-in is `src/components/sign-in/`: Privy (Google, email, wallet) when `NEXT_PUBLIC_PRIVY_APP_ID` is set, RainbowKit wallets when it is not. Use `useSignIn()`, never either library directly. Picking a wallet and signing are one step (`finish.tsx`). New people get a small card under the top corner to pick a name (`name-card.tsx`); it never stands in front of a post. Change an account only through `useSaveMe()`, so a new name shows in the corner at once. next-auth for Discord.
- Tests: Jest (`npm test`), files under `src/__tests__/*.test.ts`.

## Where things are

- `src/components/page-navigation.tsx` — `TABS` is the single source of truth for navigation. The navbar reads it too.
- `src/app/page.tsx` — homepage, one screen.
- `src/components/community/` — the Community page. `community.tsx` lays it out, `stream-item.tsx` is one post or one piece of team news, `say.tsx` is every box you type in, `emoji.tsx` the reactions. Text goes through `words.tsx` (react-markdown, no HTML or outside pictures).
- `src/lib/forum/` — the forum on the server. `about.ts` names what a conversation can be about (`org:`, `story:`, `news:`, `trip:`), `stream.ts` reads, `write.ts` writes, `reactions.ts` counts. `src/hooks/use-forum.ts` is the browser's side.
- `src/lib/forum/official.ts` — what is official (organisations' news and trips, and what verified people sign) and who may reply to it: verified people, under their own name. Stories and live events stay open. An organisation gets its tick once somebody who works there is verified.
- `src/lib/forum/examples.ts` — made-up posts that fill an empty preview. Never on the live site, never beside a real post, never saved.
- `src/lib/forum/example-people.ts` — real climate people and one piece each published, which the made-up bears share by title and link. Nobody there was asked: no account, no tick, no words of theirs.
- `src/lib/forum/communities.ts`, `src/components/community/communities.tsx` — the categories: following, mods, pins. The code still says board and community. Admins choose mods. Members are counted, never named. A mod reads no more than anyone else.
- `src/lib/impact.ts`, `src/lib/impact-entries.ts`, `src/app/api/impact/` — the impact tournament: dates, prizes, proof, one vote per account, totals hidden until the end.
- `src/app/tv/`, `src/components/tv/`, `src/lib/tv.{ts,json}` — TV: one television, and nothing else on the page. Press the picture and the guide opens on it. Every film is footage Telescope may show, played in our own player from the archive that holds it: no YouTube, no frames, no film in this repo. `docs/tv.md` has each source and its licence; add a line there before you add a film. What is on comes from the clock alone (`onAir`), so everybody sees the same. The player lives in the root layout (`tv-everywhere.tsx`), so a picture that is popped out stays on across pages.
- `src/lib/live.ts` — live events that play on the Events page. Only known sites go in a frame (`streamFrom`): films from YouTube, Twitch and Vimeo, and one post from X or LinkedIn. `src/components/player.tsx` shows them, and nothing loads from the other site before a press. In Community a post opens under its card (`media.tsx`, `src/lib/post-media.ts`).
- `src/lib/shop.ts` — what coins buy today. `src/lib/socials.ts` — links on profiles.
- `src/components/search/`, `src/lib/search.ts`, `src/app/api/search/` — one search for everything. It never names a closed conversation.
- `src/lib/stories.json` — the stories. Every number needs a source. `src/app/stories/` shows them.
- `src/lib/story-photos.{ts,json}` — one real, freely licensed photo for each story, with what is in it, who took it and its licence. A new story needs one: public domain, CC0, CC BY or CC BY-SA only, never an AI picture, and say honestly what it shows. Without one, or when it does not load, the satellite photo stands in (`story-picture.tsx`). Every photo carries its credit: © on a card, one list under the page, written out on the story.
- `src/lib/trending.ts`, `src/lib/reads.ts`, `reads-live.ts` — Trending shows every story: talk here first, then the rise in reads of a matching Wikipedia article (Wikimedia's open pageviews), then the newest. Each says why. Following is topics as well as teams (`use-stories.ts`), kept on the device until you sign in. None of the three tabs is ever empty.
- `src/components/stories/stories-side.tsx` — beside the stories: a place seen from space through the years, events, TV, the planet's numbers, news, and projects that want help.
- `src/components/explore/`, `src/lib/explore/` — other ways to see the stories (web, timeline, magazine), stickers and faces. The Earth with everyone on it is in `src/app/projects/`. Each library loads only when its view opens.
- `src/app/look.css` — the look: colours, type, panels, homepage, stories. Loaded after `globals.css` and overrides the older `retro-*` classes. Change the look here. Sizes, weights, corners and heights come only from the scale at the top; `src/__tests__/look.test.ts` checks it. Buttons only from `src/components/ui/button.tsx`. Archivo is the only typeface, one width, no serif. The logos are drawn files in `public/logos/`: Telescope in the bars, Isbjorn (Iggy) beside "Made by Isbjorn".
- `src/components/earth/`, `src/lib/earth.ts` — the Earth the bear looks at (plain WebGL, no library; `soft-earth.ts` draws it where there is none). Zoomed in on a project or country it lays NASA's sharper tiles over the sheet (`src/lib/earth-tiles.ts`, through `/api/earth` so nobody's browser asks NASA). `src/components/site-frame.tsx` puts every page under the same sky.
- `src/lib/sightings.ts`, `public/sat/` — a real satellite photo for each story, with what it shows and the date. A new story needs one: `scripts/satellite.py`.
- `src/lib/places.{ts,json}`, `scripts/places.py` — the archive photo behind each story, its land heights and its timelapse frames. `src/components/stories/story-lens.tsx` swipes through time, `closer-look.tsx` zooms.
- `blood/` — small pieces in the Blood language, built to `public/blood/*.wasm` and committed. `land/` works out the real sun and shadows on the 3D land (`src/lib/land-light.ts`). Blood is pre-alpha: browser sums only, never anything private, and the page must work without it. See `blood/README.md`.
- `src/app/organisations/[id]/` — an organisation and its landscape in 3D. The 3D land is only for these pages.
- `src/lib/organisations.{json,ts}` — what each team says on its own pages: plans, trips, news, numbers, each with its link. Update `checked` when you re-read them. Nobody is called verified or a partner until they confirm.
- `src/lib/partners.ts`, `src/lib/partner-list.ts`, `src/app/admin/organisations/` — which organisations agreed to partner, switched on by an admin. Until then the live site shows no page, logo, news, trip or follow button of theirs; the story stays, as our own writing. Ask `usePublicTeams()` in the browser and `publicTeams()` on the server, and link with `OrgLink`. Previews show everybody. A finished build on your own computer counts as live (`src/lib/live-site.ts`): build and start it with `VERCEL_ENV=preview` to see the rest.
- `src/lib/vote.ts` — the open question; each option points at news people can talk about. `src/lib/ranked.ts` counts it. While it is open only the number of votes is shown. `src/lib/treasury.json` — money in and out, one line each with a receipt.
- `src/lib/follow.ts`, `src/lib/forum/follows.ts` — who you follow, people and teams. On your account once you sign in, on your device until then. Followers are counted for everyone and never named: the follower is stored as a keyed hash.
- `src/lib/sky-time.ts`, `src/components/sky-clock.tsx` — sky, hills, stars and the page itself follow the visitor's clock: dark at night, warm at dawn and dusk. The time sits in the top bar. There is no light or dark switch, on purpose.
- `public/sw.js`, `src/app/manifest.ts` — the installable web app. It never stores the forum, profiles or API answers.
- `src/lib/forum-boards.ts` — the forum boards, and the retired ones that are hidden but not deleted.
- `src/components/site-frame.tsx` puts pages in one of four places: Home, Community, plain pages under the sky, and pages that open with a picture (one story, team or person). No page sits on a white sheet.
- `src/lib/badge-claims.ts`, `src/app/api/world/me/badges/` — "Here in <month>" is the one badge people claim themselves. A wallet's first year on Avalanche (first transaction, asked from Routescan in `src/lib/avalanche-age.ts`) is not a badge to look at or claim: your own profile asks for it once without a button, and it is the year in "Here since". Routescan's free API requires its credit on the page that shows the year.
- `src/lib/trophies.ts` — the trophies on a profile and what bronze, silver and gold take. Counted from public or checked work as the page loads (`trophies-db.ts`), so nothing is stored. Only add one that real data can back.
- `src/components/community/person-card.tsx`, `.ringed` in `look.css` — the ring round a person's picture beside a post and on their profile: their best trophy medal, blue once verified, pale until then (`ringOf` in `src/lib/trophies.ts`). A mouse over the picture or name opens their trophies and numbers. An anonymous post never carries medals, so its ring is always pale: `authorsOf` does not look them up.
- `src/components/profile/`, `src/app/profile/[address]/` — a person. It loads in the shape it will have and asks for itself once, so nothing jumps: keep it that way. Notes on a profile are signed with the session's own name.
- `src/app/research/` — continuous research bounties, paper archive.
- `src/app/projects/`, `src/components/projects/` — what is being built, on the Earth: pick a topic on the line and only its projects show, a bigger circle for a higher impact score (`src/lib/project-map.ts`). The list beside it is this year's impact board: `src/lib/impact-score.ts` holds each number against a goal of its own kind, and only a dated number from this year or last counts. A new number needs `of`, what it counts. A picked topic takes the map's place: its name, then its own projects on their shelves. Below the map a little world for each topic, where every solar panel or tree is a project (`topic-cards.tsx`, `scene-art.tsx`): one link each, all in the same look, moving a little and slowly. Every project has a real topic: nothing goes in "other", and the form does not offer it. A logo stands on plain white with no frame. The address holds what you look at (`?topic=`, `?country=`, `?q=`, `?project=`). Counting is in `src/lib/world/builder-board.ts`; the real projects and teams are in `src/lib/open-projects.json`, and the page behind each home and number in `docs/project-homes.md`. No source, no number. Not the shop/admin Project directory.
- `src/lib/project-votes.ts`, `src/lib/project-votes-db.ts`, `src/hooks/use-project-votes.ts` — a vote for a project: the upvote a post gets, kept the same way (a `Reaction` on `project:<id>`), one from each account, none for your own. The most votes come first. Money shows on a project only when a line in `src/lib/treasury.json` names it with `project`. Under a finger the circles are too small to hit, so a tap on the Earth picks the nearest one (`world-map.tsx`).
- `src/app/tournaments/`, `src/components/tournament/` — the impact tournament as a climb (`climb.tsx`, the mountain in `climb-land.ts`): a camp for each week, and a project moves one camp up for each week it brings proof. Bear picked the climb and called the track that replaced it for a day terrible: do not bring lanes back. Under it the kinds of impact stand as one plain list (`Ways` in `event.tsx`). `src/lib/climate-events.ts` is the shape any competition takes here; its hackathon is a labelled example and fills a preview only. Closed until `opens` is set in `src/lib/impact.ts`. `/tournaments/[number]` are the older seasons with brackets, still reached from their entries and rounds.
- `src/app/calendar/`, `src/components/calendar/` — Events, day by day, with the month on the left. Not a tab: Community leads here. A live event opens on top with live chat beside it. Old links still open: `?event=`, and `?video=` for a video somebody shared, which is an ordinary Community post (`src/lib/forum/videos.ts`). YouTube's still pictures come through `/api/videos/picture`.
- `src/lib/forum/chat.ts` — the live chat. The same answer for everyone, kept for a week; an anonymous line never carries its writer's address.
- `src/lib/happenings.ts`, `src/lib/climate-days.json`, `src/lib/ics.ts` — live events, trips, world days and Discord events as one list. It still works when Discord does not answer.
- `src/app/shop/`, `src/components/shop/`, `src/lib/collections/` — the shop: merch first (below), then to collect: the Puppets, two things for coins earned in Community, and collections that projects make themselves (`/shop/new`). An admin says yes on the collection's own page before others see it. Made-up examples fill a preview only.
- `src/lib/merch.ts`, `src/components/shop/merch.tsx`, `merch-coins.tsx` — Iggy merch. Designs only: nothing is made, sold or redeemed until Bear says so. “I want one” is a vote on `merch:<id>` (`/api/shop/wants`), kept like a vote for a project. Coins are earned here, never bought, sold or cashed out.
- `src/lib/conservationists.ts`, `src/components/shop/their-shops.tsx` — people we admire and their own official shops. Nobody there was asked: no photo, logo, quote or hint that they back Telescope. Open each shop again before you change `SHOPS_CHECKED`.
- `src/lib/market/`, `src/app/api/market/` — the Puppets' real past sales, and trading them for AVAX between people's own wallets (Seaport). Trading is off unless `MARKET_OPEN` is exactly `true`: only Bear says when.
- `src/lib/world/config.ts` — every tunable number for tournaments. Change numbers here only.
- `src/lib/world/{trust,voting,retention,scout,research}.ts` — scoring / succession engines, pure functions with tests.
- `src/lib/world/{audience,forum-access}.ts` — who can read a post. Pure, tested.
- `src/app/api/world/**` — API. Privacy rules are enforced here, never in the client.
- `archive/` — pages and components no longer linked. Excluded from typecheck. Kept so nothing is lost, deleted freely when clearly dead.

## Product thesis

Telescope is about climate solutions: what is working, who is building it, and
what to build next. Topics are energy, oceans, forests and land, air and carbon,
wildlife, open tech and policy. Wallets and wallet voting exist but are never
the point, and nothing should assume a blockchain. Missions and tournaments lead to Arctic
conservation journeys — the bear is the reason, not the pitch.

## Rules for changes

- Nothing is required to *build* the site. A missing key switches its feature
  off (`featureFlags` in `src/env.ts`); it never fails a deploy. The exception
  is encryption: `src/lib/world/crypto.ts` refuses a fallback key in production.
- Any route touching the database declares `dynamic = "force-dynamic"`, or Next
  will run it at build time. One of them used to delete every forum board.
- Never expose who vouched for whom, or an individual ballot. Aggregates and
  hash-committed tallies only.
- Forum posts carry an audience policy set by their author, over provable
  attributes and never over names. It is enforced in the API, evaluated as an
  AND down board → thread → post, and has no admin bypass. Default is open and
  posting must stay one tap. See `docs/forum-access.md` and
  `src/lib/world/audience.ts`.
- Research paper entries are blind to reviewers: strip author, crew, faction
  and region server-side.
- Adding a new top-level tab is a product decision, not a cleanup. Ask first.

## Env

See `.env.example`. All optional for building. For a working deployment:
`DATABASE_URL`, `NEXTAUTH_SECRET`, `WORLD_ENCRYPTION_KEY`, `CRON_SECRET`,
`WORLD_ADMIN_ADDRESSES`, and the Discord keys if you want Discord sign-in.
