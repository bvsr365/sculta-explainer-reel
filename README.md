# sculta-explainer-reel

An agent skill for making 55-75 second vertical 3D explainer reels: "what happens if..." stories told over clean 3D
cutaway scenes.

It covers the whole job: story, narration script, shot list, voiceover, 3D models, animation and the finished MP4. The
scripts are included, along with a two-shot starter. No AI-generated images or video: the scenes are real 3D.

## The stack

| Tool | Job | Script |
|---|---|---|
| [ElevenLabs](https://elevenlabs.io) | voiceover and the time of every word | `scripts/voice.mjs` |
| [Sculta](https://github.com/wrong-nebula/sculta) | models the 3D assets and exports them as GLB | `scripts/tools/build-models.mjs` |
| [Three.js](https://threejs.org) | animates, lights and draws every frame in headless Edge or Chrome | `scripts/render.mjs` |

The browser also encodes the video (WebCodecs, with [Mediabunny](https://mediabunny.dev) writing the MP4), so you
don't need ffmpeg.

## You need

- Node 22 or newer
- Sculta, installed from its repo. If it isn't found, set `SCULTA_EXE` to its path
- Edge or Chrome, and a GPU. If the browser isn't found, set `BROWSER_EXE`. Plain Chromium usually lacks the video encoders
- your own ElevenLabs API key, for the voice only

Tested on Windows 11 with Edge and Sculta 0.4.7. It looks for the Mac and Linux programs too, but nobody has tried it there.

## Try it

This makes a two-shot test video. It has no voice yet, so it needs no key:

```
node scripts/new-reel.mjs my-reel
cd my-reel/build
npm ci
node voice.mjs --estimate
node render.mjs
```

For the real voice, set the key for this terminal only, then make the voice and render again:

```
export ELEVENLABS_API_KEY=...        # PowerShell: $env:ELEVENLABS_API_KEY = "..."
node voice.mjs
node render.mjs
```

The key is only read from that variable. The scripts never print it or save it.

## Files

- `SKILL.md` - the skill: who does what, commands, tool notes and the steps
- `story.md` - the beat structure, the writing rules and a full example script
- `plan.md` - a 19-shot example shot list for that script
- `scripts/` - the pipeline and the two-shot starter, copied into each new reel

## Use it as a skill

Copy this folder into your agent's skills folder. For Claude Code, that is `~/.claude/skills/sculta-explainer-reel`.

Then ask for a reel, for example: "Make a 3D explainer reel about what happens if you bury a shipping container in your
backyard."

## Packages it installs

three.js (MIT), Mediabunny (MPL-2.0), puppeteer-core (Apache-2.0) and the Nunito font (OFL 1.1). The music and sound
effects are made in code, so there are no audio files to license.
