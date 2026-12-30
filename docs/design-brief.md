# Telescope design brief

For any AI or person changing how Telescope looks or reads. Read it before
starting and check against it before finishing. If Bear says something newer,
Bear's words win: update this file.

## The idea

You stand in a drawn Arctic at the real time of day, beside a bear with a
telescope. What the telescope sees is real: satellite photos, field teams,
sourced numbers. Drawn world outside, real world inside the lens.

- **For:** people who care about climate solutions, and the scientists and field
  teams doing the work. Nobody needs to know what a wallet is.
- **Job of the site:** get people talking to each other and to the teams.
- **Bar:** Bear called an earlier version good foundations, but not visually
  impressive. Correct and tidy is not enough. Make visuals look better.

## What Bear loves, and what to do with it

| Bear's words | So |
|---|---|
| "really do like this landing page" | It is the reference for every page. Home stays one screen. |
| "it should be all about interaction" | Reply, react and vote where you are reading, without opening another page. |
| "you don't have to do too much clicking" | The next useful thing is already on screen. |
| "taking me away from the website. I don't want to do that" | News opens as a conversation here. The source is a small link inside it. |
| "community and organizations should be talking ... together" | One stream. Teams and people differ by a small mark, not a separate page. |
| "i want real photos" | Real, dated, credited photos carry a page. |
| "utilize the good tech ... rather than just the slop" | Use a proven open-source part before writing one by hand. |
| "more of that golden hue on the other elements" | At dawn and dusk the light falls on panels and photos too, not only the sky. |

Swiped yes: satellite photos, maps, 3D land, people in the field, giving, events.
Swiped no: colour effects, scroll tricks, decoration.

## The look

- **Colour:** tokens in `src/app/look.css`. Blues of sky and ice do the work.
  Sun yellow `--sun` marks the one main action on a screen, so it keeps meaning.
- **Type:** Archivo only. Get contrast from size and width: one very large
  heading, then clearly smaller text.
- **Boldness:** one memorable thing per screen, with everything near it quiet.
- **Containers:** use space and alignment to group things. Draw a box only
  around something you can act on. Boxes inside boxes make a page look like a
  form.
- **Motion:** it answers a tap, or it is the sky. Respect reduced motion.
- **Words:** plain, short, sentence case. Buttons say what happens. Money shows
  as money, with no crypto wording. If cutting a third of the text loses
  nothing, cut it.

### Example: an empty page

- Weak: a grey icon in an outlined box, "No events scheduled".
- Strong: a real photo of a place on the next trip, its date, and one yellow
  button, "Join this trip". With no trip either, one line that invites the first
  post.

### Example: team news

- Weak: a list of headlines that link to other websites.
- Strong: the team's post in the stream with its photo, two replies showing, and
  a reply box ready to type in.

## How to work

1. **Look first.** Screenshot the page and the homepage side by side. Say what
   makes the page weaker.
2. **Plan in three lines.** The page's one job, its one memorable thing, and what
   you will remove. If the plan would suit any other website, change it.
3. **Build with real content.** Real stories, teams, dates and photos. Never
   invent people, posts or numbers. Label a sample as a sample.
4. **Look again.** 390 and 1440 wide, at noon, sunset and night, with content
   and empty. Fix what you see, then look once more.
5. **Stop at the edge of the task.** Leave privacy rules, tabs and working
   features as they are unless they are the task.

## Done when

- Cover the logo: you could still tell it is Telescope.
- Squint: one thing stands out, and it is the right thing.
- On a phone, the first screen shows something to read or do.
- A visitor can take part within one tap, or is told plainly why not.
- Text over a photo is readable across the whole photo.
- Loading, empty and error states look designed.
- Every photo has a date and credit, and every number has a source.

## Asking for a change

One page at a time works best. Fill in what you know and leave the rest:

> Improve **[page]**. Its one job is **[job]**. I want it to feel like
> **[a page, photo or site, attached]**. Keep **[what works]**. What bothers me
> is **[what you see]**. Follow `docs/design-brief.md`, and show me phone and
> computer pictures.

## Where this comes from

- [Anthropic: prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices): give reasons and examples, say what to do rather than what to avoid.
- [Anthropic: prompting Claude Opus 5.6](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-6): it keeps visuals simple unless asked for better ones.
- [Anthropic: frontend aesthetics](https://platform.claude.com/cookbook/coding-prompting-for-frontend-aesthetics): guide type, colour, motion and background separately.
- [OpenAI: designing delightful frontends](https://developers.openai.com/blog/designing-delightful-frontends-with-gpt-5-4): one composition on the first screen, few cards, check with screenshots.
- [Nielsen Norman Group: prompts for design](https://www.nngroup.com/articles/vague-prototyping/): vague prompts give patchwork pages, so use references and real content.
