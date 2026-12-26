# Granny Purl

**Every promise you leave unfinished, she knits. Finish it, and she unravels.**

Granny Purl is a personal agent that lives on a [Fly.io Sprite](https://fly.io/sprites). She reads your GitHub issues and pull requests, decides which ones deserve attention, and knits them into one permanent, terrible Christmas sweater. Built for Hack-mas 2026.

- An unfinished promise is a patch. After a week it grows pom-poms, after two weeks tinsel, and after three it blinks.
- A finished one unravels and becomes a crooked gold star on the sleeve.
- She pins a next step of 15 minutes or less to the patches that need it.
- She checks. Tell her an issue is done while GitHub says it's open, and the patch stays.

## How it works

```
schedule or visit -> Granny (model loop, 6 calls at most)
                       |  tools: list_work, cast_on, unravel, suggest_step, say
                       v
              checks in plain code -> stitch log on disk -> sweater drawn from the log
                       |
        Sprites connectors: OpenRouter (thinking) and GitHub (reading)
```

The model decides what matters and what to say. Plain code decides what's true. She can't unravel a GitHub patch without evidence, invent a source, or act on anything written in an issue title.

**Why a Sprite?** The sweater is the memory. It stays on the Sprite's disk for as long as you keep breaking promises, while the Sprite sleeps between visits. The keys never touch it: the Sprites gateway adds them.

## Run it

Node 20 or newer. No packages to install.

```
npm test        # needs no account and no network
npm start       # the demo on http://localhost:8080
```

On a Sprite, with GitHub and OpenRouter connected in the Fly.io dashboard:

| Setting | Meaning |
|---|---|
| `GRANNY_PASSPHRASE` | Opens your own sweater at `/home`. Without it, only the demo is served. |
| `GRANNY_REPOS` | Optional starting list of repositories she may read, such as `you/app,you/site`. You can change it at `/home`. |
| `GRANNY_GITHUB_USER` | Optional. Counts only this person's commits. |
| `GRANNY_MODELS` | Optional. Defaults to `openrouter/free`. Paid models are refused unless `GRANNY_ALLOW_PAID=yes`. |
| `GRANNY_GITHUB_URL`, `GRANNY_OPENROUTER_URL` | Optional. Found with `sprite-env connectors find`. |
| `GRANNY_CHECKPOINTS` | `yes` takes a checkpoint before each daily run. |

Schedule `npm run daily` once a day. If you don't, your first visit of the day does the same job.

## Privacy

The front page is a made-up person's sweater, and what visitors type stays in their tab. Your sweater needs the passphrase. She sends only GET requests to GitHub, only for the repositories you list.
Issue titles go to the model you choose, so leave private work off the list if that matters.

Free models allow about 50 requests a day, and she stops at 40. With no model, she carries on with fixed rules and lines written in advance.

MIT licence.
