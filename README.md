# Tide

A beach at night. Things wash up, and the waves ring whatever they reach.

**[tide.daystack.space](https://tide.daystack.space)**

![Shells, driftwood and sea glass at the edge of a glowing sea, under the moon](public/share.jpg)

- **Let the waves play.** Twelve kinds of things wash up, each with its own voice. Three of them are rare, and your collection remembers what you have found. A wave rings them from left to right as it runs up the sand.
- **Arrange them.** Drag things to where you want them to sound. Near the water they ring with every wave, and higher up only with the big ones. Drop one in the sea to give it back.
- **Move the moon.** Drag it up and the tide comes in. It has tonight's real phase.
- **Meet the neighbours.** A crab wanders about and borrows your shells. A buoy tolls as it floats. Oystercatchers run from the waves and leave footprints.
- **Change the weather.** Rain, wind, or a storm with distant thunder.
- **Stir the water.** It glows, as some seas do when tiny living things are touched.
- **Draw in the sand.** The sea smooths it away.
- **Send it.** A link holds your whole beach, with its tide, its weather and a tune you recorded. It works without a server.
- **Put a message in a bottle.** It washes up on the beach of whoever opens the link.
- **Keep it.** Save a large picture, or film 15 seconds with the sound.

Every sound is a recording of something real, and they are all in the public domain. See [the list](src/recordings/LICENSE.md).

There are no accounts. Your beach stays in your browser.

## Run it

You need Node 22 or later and pnpm.

```
pnpm install
pnpm dev
```

`pnpm build` checks the types and builds the site into `dist`. `pnpm test` tests that build in a real browser, using [agent-browser](https://github.com/vercel-labs/agent-browser). If your computer has a graphics chip, `GPU=1 pnpm test` is much faster.

## How it works

| File | What it does |
|---|---|
| `src/beach.ts` | Hands, keyboard, waves, and everything lying on the sand |
| `src/shore.ts` | Where the edge of the water is, for the sound and for the picture |
| `src/finds.ts` | The things that wash up, and what each one sounds like |
| `src/find.frag.glsl` | Draws the things, with no 3D models or images |
| `src/water.frag.glsl` | Moves the water and its light |
| `src/sand.frag.glsl` | Remembers what is drawn in the sand, and where it is wet |
| `src/beach.frag.glsl` | Draws the whole picture |
| `src/renderer.ts` | Runs the shaders |
| `src/weather.ts` | Rain, wind and lightning |
| `src/birds.ts` | The oystercatchers |
| `src/collection.ts` | What you have found so far |
| `src/tune.ts` | Records a tune and plays it back |
| `src/pack.ts` | Packs a beach or a letter into a link, and checks what comes out of one |
| `src/keep.ts` | Sends links, and saves pictures and films |
| `src/moon.ts` | Tonight's moon |
| `src/sound.ts` | Plays the recordings |

## Licence

[MIT](LICENSE) for the code, CC0 for the recordings. The fonts have [their own licences](public/third-party.txt). To help, see [CONTRIBUTING.md](CONTRIBUTING.md).
