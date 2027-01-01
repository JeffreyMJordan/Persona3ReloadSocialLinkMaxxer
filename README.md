# Persona 3 Reload Social Link Maxxer

Reads a Persona 3 Reload save and works out a day-by-day route to max every Social Link from that point. It can also fit in a romance, a Christmas Eve date and Linked Episodes.

Use it as a web page or from the command line. Both run on your own computer, and saves are never uploaded or modified.

[Try the web page](https://jeffreymjordan.github.io/Persona3ReloadSocialLinkMaxxer/)

## Run it

Needs Node 22 or newer.

    npm install
    npm start              # builds, then serves http://localhost:4173
    npm test
    npm run build          # writes the website to dist/
    npm run build:single   # also writes one HTML file that opens without a server
    npm run build:cli      # writes the command-line program to dist-cli/p3r-plan
    npm run explore -- SaveData001.sav --romance empress --episodes ken
                           # writes the route views for one search to dist-explore/

`dist/` is plain HTML, CSS and unminified JavaScript, one `.js` file per `.ts` file, with no bundler or framework.
Browsers won't load JavaScript modules straight from disk, so use `npm start` or the single file for local use.

To publish, push to `main` with Settings > Pages > Source set to "GitHub Actions".

## Command line

`p3r-plan` reads a save on stdin and writes the mod's `plan.txt` to stdout. Warnings go to stderr.
It uses the same solver as the page.

    p3r-plan < SaveData001.sav > plan.txt
    p3r-plan --romance mitsuru --episodes ken,junpei --seconds 15 < SaveData001.sav > plan.txt

`p3r-plan --help` lists every option. The exit status is 0 if a plan was written, 1 if the save can't be planned, and 2 for a usage mistake.
The shell empties `plan.txt` before the program starts, so to keep an old plan when something fails, write to another file and then `mv` it.

`npm run build:cli` makes a program that runs without Node installed, on the kind of system it was built on.

## What it reads from the save

- The date and time of day, your level, yen and social stats.
- The rank and points of every Social Link, and how far along their introductions are.
- The arcana of the Personas you're holding.
- **Which dorm PC software you've used.** The save keeps the net cafe's stock, and each program is sold once. So a program that's sold out and not in your bag has been used. Digital Cram School is free and has no stock. It counts as used when you've had more PC sessions than the other programs explain.
- Which restaurant and Big Eater unlocks you have.
- Exam results, Linked Episode progress and romance choices.

If the net cafe's stock can't be read, the page asks which software you've used, and `p3r-plan` tells you to use `--software`.

## How it works

| File | Job |
|---|---|
| `src/save.ts` | Decrypts the save and reads everything listed above |
| `src/rules.ts`, `src/points.ts` | Calendar, availability, unlock steps, activities, point thresholds |
| `src/episodes.ts` | Linked Episode windows and effects |
| `src/answers.ts` | Best choices for link scenes, class questions and exams |
| `src/arcana.ts` | The weakest Persona of each arcana, and the level the plan expects you to have |
| `src/romance.ts` | Romance routes, their answers, and the Christmas Eve date |
| `src/engine.ts` | Plays the calendar forward and searches for a better route |
| `src/describe.ts`, `src/modplan.ts` | Wording, and the plan file for the mod |
| `src/request.ts` | Turns a save and the player's choices into something to solve |
| `src/worker.ts`, `src/ui.ts` | Background search and the page |
| `src/explore.ts` | Records the routes a search tries, for the views |
| `src/views.ts`, `src/tree.html`, `src/calendar.html` | The views of those routes |
| `cli/p3r-plan.ts` | The command line |
| `cli/p3r-explore.ts` | Writes the views as files |

Each route comes from a set of priorities: how much each link matters, how early to raise each stat, and so on. The solver plays the whole calendar with those priorities, nudges them, and keeps what works better. How many routes it tries depends on your computer and how much of the year is left. A Steam Deck tries about a thousand in four seconds from late May.

The solver looks for a route that maxes every link and includes every Linked Episode and Christmas Eve date you asked for. If it can't find one, it shows the closest, with a warning, and gives up link ranks before the episodes or date.

```
              save file (date, stats, links, yen)
                             │
                             ▼
┌─ OUTER: search() ── simulated annealing over ~35 weights ───┐
│                                                             │
│       ┌──────────────────────────────────┐                  │
│  ┌───►│ nudge 1–5 weights at random      │                  │
│  │    └────────────────┬─────────────────┘                  │
│  │                     ▼                                    │
│  │  ┌─ INNER: run() ── greedy, one full playthrough ─────┐  │
│  │  │                                                    │  │
│  │  │  for each day, for each slot (day, evening):       │  │
│  │  │                                                    │  │
│  │  │    legal options        score                      │  │
│  │  │    ├─ Kenji             0.42                       │  │
│  │  │    ├─ Maiko             0.71  ◄── take the highest │  │
│  │  │    └─ study             0.15                       │  │
│  │  │                                                    │  │
│  │  │    update state, go to next slot (no backtracking) │  │
│  │  └──────────────────┬─────────────────────────────────┘  │
│  │                     ▼                                    │
│  │    ┌──────────────────────────────────┐                  │
│  │    │ score the finished route         │                  │
│  │    │   -100 per missing rank, etc.    │                  │
│  │    └────────────────┬─────────────────┘                  │
│  │                     ▼                                    │
│  │        at least as good as current?                      │
│  │          │                    │                          │
│  │         yes                   no                         │
│  │          ▼                    ▼                          │
│  │     keep weights      usually discard, sometimes keep    │
│  │          │            (less often as time runs out)      │
│  │          │                    │                          │
│  └──────────┴────────────────────┘                          │
│             repeat until time runs out                      │
└────────────────────────────┬────────────────────────────────┘
                             ▼
          replay the best weights, recording each day
                             │
                             ▼
                      day-by-day plan
```

The option scores in the inner box are only examples.

Once there's a plan, two more tabs show what the search tried. **Every route it tried** is a tree that splits wherever routes made different choices. **Choices by day** shows how often each choice was picked on each day. Both show what the search tried, not everything that's possible. Long searches find more routes than the tree can draw smoothly, so it shows about 3,000 of them, spread over the whole search.

A matching Persona gives extra points, but the game won't fuse one above your own level. So the plan only asks for an arcana
once you should have reached its weakest Persona's level, or if one was in your stock when you saved. Before that, visits count without
the bonus. How long to put off those visits is one more weight for the search. The page lists each arcana with the date you first need it.

A complete route is a real route under these rules. A failed search is not proof that no route exists.

## The in-game mod

`mod/` has a prototype that shows the day's plan inside the game on Windows and Steam Deck. See [mod/README.md](mod/README.md).

## The JSON

"Download JSON" on the page saves the same plan as data, one entry per day in `days`. Two fields hold answers:

- `classAnswer`: that day's teacher question or exam, as `{ option, text }`.
- `day.answers` or `evening.answers` on a rank-up: one list per question. Any entry in a question's list is equally good.
  `option` counts from the top, and `why` marks choices that matter for something other than points.

A Christmas Eve date appears as `kind: "date"` in both slots.

Ticked Linked Episodes appear as `kind: "episode"`, or in `freeEpisodes` when they don't use up a time slot.

Questions where every option is equal are left out. An empty list means anything works.

## What it doesn't know

- Dorm hangouts are not scheduled. Reserve afternoons for anything else you want to keep free.
- Junpei's optional white flowers scene and Takaya's scenes are left out. They give no reward.
- Linked Episode progress is read from the save's own counters, but hasn't been tested on a save with an episode in it.
- Sunday invitations, film festival dates and dog walks also add link points. The plan doesn't use them, so treat them as a bonus.
- Tartarus income varies, so costs are shown but not limited after the first Tartarus night.
- Whether you were in Tartarus the night before the save, so Mr. Edogawa's medicine is only suggested after Tartarus nights in the plan itself.
- Your future level. The plan assumes your Tartarus nights bring you up to the level guides recommend for each full moon (10, 16, 24, 31, 39, 46, 54, then guesses of 61 and 68 for December, then 76). If you fall behind, load a newer save.
- Whether you've fused a Persona away since the save, have a free slot for one, or can afford it.
- Exam result flags are read by name from the modding community's list. The one for a good result has been seen in a save made after the May exams. The one for top of the class hasn't been seen yet.
- It assumes the best answer in every scene. You can pick one romance; everyone else gets the friendship answers.
- Romance flags are read by name from the modding community's list, but haven't been tested on a save with a romance in it. So you get a warning about a missed romance, but can still plan it.
- Romance answers come from p3Reload and haven't been checked in game. The Christmas Eve ranks (9 for Yukari, Fuuka and Mitsuru, 10 for Yuko and Chihiro) match the game's table.
- Episode Aigis saves are not supported. Only Steam saves have been tested, all from April and May.

After any surprise, save in game and load the new file.

## Known disagreements between sources

These match tables dumped from the running game: points needed for each rank, stats needed to start each link,
which romance answers are remembered, the Christmas Eve ranks, and school holidays.

The day-by-day calendar was compared with aqiu384/megaten-database. Its author compiled that, so it is good evidence but not game data.

Where sources still differ, the stricter value is usually used. Examples:

- Akinari's first day: August 23 here, August 9 in some guides.
- Fuuka needs Keisuke at rank 2 here, rank 1 in most guides. Tanaka needs Maya at rank 4 here, rank 3 in one.
- Mutatsu needs Courage 4 here and in most guides. The game's table says 3, and a few guides say 2.
- Hidetoshi is closed on November 6, 11 and 13 here. One guide's notes close him from November 3 to 29.
- A few answers score higher here than in megaten-database, such as Mitsuru's ranks 5, 6 and 8.
