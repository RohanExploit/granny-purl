# Granny Purl

**Every promise you leave unfinished, she knits. Finish it, and she unravels.**

Granny Purl is a personal agent that lives on a [Fly.io Sprite](https://fly.io/sprites). She reads your GitHub issues and pull requests, decides which ones deserve attention, and knits them into one permanent, terrible Christmas sweater. Built for Hack-mas 2026.

- An unfinished promise is a patch. After a week it grows pom-poms, after two weeks tinsel, and after three it blinks.
- A finished one unravels and becomes a crooked gold star on the sleeve.
- She pins a next step of 15 minutes or less to the patches that need it.
- She checks. Tell her an issue is done while GitHub says it's open, and the patch stays.

## How it works

```
schedule or visit -> Granny (model loop, 12 moves at most)
                       |  tools: list_work, look_closer, cast_on, unravel, suggest_step, say
                       v
              checks in plain code -> stitch log on disk -> sweater drawn from the log
                       |
        On the Sprite: a small open model (thinking)
        Sprites connector: GitHub (reading)
```

The model decides what matters and what to say. Plain code decides what's true. She can't unravel a GitHub patch without evidence, invent a source, quote a date or number she was never shown, or act on anything written in an issue title.

**Her own head.** She thinks with [Qwen3-4B](https://huggingface.co/Qwen/Qwen3-4B-GGUF), running on the Sprite's own processor. There is no model account, no key and no bill per word. A grammar limits each answer to the moves that are allowed at that moment, so a small model can't misspell a tool or name a patch that isn't there. The model is loaded for one sitting, about a minute, and then let go so the Sprite can sleep.

**Why a Sprite?** The sweater is the memory. It stays on the Sprite's disk for as long as you keep breaking promises, while the Sprite sleeps between visits. The GitHub key never touches it: the Sprites gateway adds it.

## Run it

Node 20 or newer. The tests and the demo need no packages.

```
npm test        # needs no account and no network
npm start       # the demo on http://localhost:8080
```

On a Sprite, with GitHub connected in the Fly.io dashboard:

```
sh scripts/deploy.sh your-org       # from your computer: copies her over and starts her
sh scripts/get-brain.sh             # on the Sprite: her model, about 2.5 GB
sh scripts/set-repos.sh you/app,you/site
sh scripts/sit.sh                   # one sitting now
node scripts/rehearse.js 3          # three sittings that save nothing
```

| Setting | Meaning |
|---|---|
| `GRANNY_PASSPHRASE` | Opens your own sweater at `/home`. Without it, only the demo is served. |
| `GRANNY_REPOS` | Optional starting list of repositories she may read, such as `you/app,you/site`. You can change it at `/home`. |
| `GRANNY_GITHUB_USER` | Optional. Counts only this person's commits. |
| `GRANNY_MODEL_FILE` | The model file. `scripts/start.sh` sets it once `get-brain.sh` has run. |
| `GRANNY_MODELS` | Only without a model file, with OpenRouter connected. Defaults to `openrouter/free`. Paid models are refused unless `GRANNY_ALLOW_PAID=yes`. |
| `GRANNY_GITHUB_URL`, `GRANNY_OPENROUTER_URL` | Optional. Found with `sprite-env connectors find`. |
| `GRANNY_SHOW`, `GRANNY_OWNER` | `yes` and a first name put your sweater on the front page: only work from repositories GitHub says are public, never what you told her. |
| `GRANNY_CHECKPOINTS` | `yes` takes a checkpoint before each daily run. |

`sh scripts/schedule.sh` on the Sprite has her knit every morning and go back to sleep. Without it, your first visit of the day does the same job.

## Privacy

The front page has a made-up person's sweater to play with, and what visitors type stays in their tab. Your own sweater needs the passphrase, unless you choose to show the part made of public repositories. She sends only GET requests to GitHub, only for the repositories you list.
With her own model, issue titles never leave the Sprite. With OpenRouter they go to the model you choose.

She stops at 40 moves a day. With no model, she carries on with fixed rules and lines written in advance.

MIT licence.
