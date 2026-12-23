---
name: sculta-explainer-reel
description: Plan and make a 55-75 second vertical 3D explainer reel (Zack D Films style), a "what happens if" story - story, narration script, shot list, 3D models and animation. Uses Sculta (modeling 3D assets), Three.js (animation and rendering) and ElevenLabs (voiceover). Use when asked for a 3D explainer reel, a "what happens if" video, a 3D cutaway story or "/sculta-explainer-reel".
---

# Sculta explainer reel

A narrator tells a short story over clean 3D cartoon scenes, most of them cutaways.
1080x1920, 55-75 seconds.

The scripts that do it are in `scripts/`, with a two-shot starter.
There are no keys in this folder.

## Who does what

| Job | Tool | Not its job |
|---|---|---|
| Model the 3D assets and export them as GLB | **Sculta** | animation, final frames |
| Animate, light, move the camera, render the frames | **Three.js** | building detailed models by hand |
| Voiceover and word timings | **ElevenLabs** | - |

- **Sculta** - https://github.com/wrong-nebula/sculta. Makes every model: cast, machines, buildings, ground slices.
- **Three.js** - loads the GLBs (`GLTFLoader`) and does everything that moves. Simple effects (rain, smoke, sparks,
  dust, ropes that change length) can be made straight in Three.js.
- **ElevenLabs** - `scripts/voice.mjs` makes the narration and the word timings. It needs the user's own API key in the
  `ELEVENLABS_API_KEY` environment variable. Never write the key in a file, a command that gets saved, or this folder.

No AI-generated video or images: the scenes are real 3D.

## Sculta notes (checked on 0.4.7)

- Install it from its repo and check that `sculta` runs. `sculta spec` prints the modeling language, `sculta spec scene`
  the part on groups and pivots.
- Export: `sculta eval --scene --out truck.glb truck.sculta`. Without `--scene` only the last part is exported.
- Each named part becomes its own GLB node with the same name, so Three.js can find it with `getObjectByName`.
  **Make everything that moves its own part** (wheel, door, lid, arm), and set its hinge with
  `| pivot((x,y,z))` last, so it turns around the right point. Nest parts with `group("truck/cab")`.
- Sculta is Z-up and glTF is Y-up. Check the size and direction of the first GLB in Three.js before making the rest.
- Cutaways: cut the front off the model with a box (`cut`) so the slice is solid. The online docs mention
  `--mode section` and `--aa`, but 0.4.7 doesn't have them.
- `sculta render` draws a PNG preview. Use it to check a model, never for the final frames.

## Start a reel

Needs Node 22 or newer, Sculta, and Edge or Chrome on a computer with a GPU. ffmpeg isn't needed: the browser's own
encoders write the MP4. Plain Chromium usually can't make H.264 and AAC, so use Edge or Chrome. Tested on Windows 11
with Edge only; the Mac and Linux paths are untested.

```
node scripts/new-reel.mjs my-reel     # copies the scripts to my-reel/build, with a two-shot starter
cd my-reel/build
npm ci
node voice.mjs --estimate             # made-up timings and no sound: build the shots before paying for a voice
node tools/build-models.mjs           # models/gen/*.mjs -> models/*.sculta -> assets/*.glb
node tools/still.mjs                  # one still per shot, in out/stills
node render.mjs                       # the MP4, in my-reel/
```

| Command (in `build`) | Does |
|---|---|
| `node voice.mjs` | `../narration.txt` -> `../voiceover.mp3` + `../voiceover-words.json`, with ElevenLabs |
| `node voice.mjs --check` | transcribes the voiceover and compares it with the script |
| `node voice.mjs --voices` | the voices the account can use; pick one with `--voice <id>` |
| `node tools/build-models.mjs hero --preview` | one model, plus a preview picture in `out/preview` |
| `node tools/still.mjs s03 12.5` | full-size stills of a shot or a time |
| `node tools/still.mjs --sheet all --times 3` | contact sheet in `out/sheets` |
| `node tools/audit.mjs` | every frame: captions over faces, faces out of the picture |
| `node render.mjs` | models, frames, sound, MP4, checks. `--skip-models`, `--no-music`, `--no-effects` |
| `node tools/verify.mjs` | checks the finished MP4: tracks, length, playback, voice sync, frames |

Files to edit for a new reel:

- `../narration.txt` - the script
- `src/film.js` - which words each shot covers, and the caption groups. Shots start on their first word, so new timings
  move the cuts by themselves
- `src/shots/` - one function per shot, listed in `index.js`. `demo.js` shows the shape
- `src/sound.js` - when the effects play
- `models/gen/*.mjs` - the models, written with the helpers in `sc.mjs`. Colors come from `src/palette.js`

Ready to reuse: two posable characters (`chars.mjs`, `rig.js` with arm and leg IK), a lot with houses and trees
(`setting.mjs`, `lot.js`), sky and lights (`stage.js`), and ropes, smoke, sparks and drops (`fx.js`).

## Three.js notes

- One timeline driven by the voiceover: every position is a function of the time `t`, never of the real clock, so any
  frame can be drawn again and comes out the same. Use `rand(seed)`, not `Math.random()`.
- Each frame is the average of 20 slightly shifted renders. That gives soft shadows, motion blur and clean edges.
- About 0.1 s a frame on a desktop GPU: about 3 minutes for a 70 s reel.
- Soft daylight: one sun with soft shadows, a sky fill light, smooth simple materials, saturated natural colors.
- Things that are held or hung go wrong first. Place hands and ropes from the object itself (`reach`, `Rope`), and
  measure the gaps.

## Steps

1. **Story.** Read `story.md`, then write 180-220 words in its beat order. Check that every fact is true. If the user
   gives a script style, it wins over the beat order; the rules on words, pictures and length still hold.
2. **Shot list.** Follow the layout of `plan.md`: 15-20 shots (a few more if the lines are short), about 60% cutaways.
   The "Say" lines together must be the whole script, word for word.
3. **Voiceover.** Run `new-reel.mjs`, put the script in `narration.txt`, then make the voice with `voice.mjs`: a clear middle-aged American narrator at 3.2-3.6
   words a second, calm for a story, punchier for a fast build-up. The timings set the length of each
   shot and the captions. Every run costs credits, so settle the script first with `--estimate`.
4. **Model the assets in Sculta.** Write them in `models/gen`. Build the cast, the props and the setting once, export them as GLB and reuse them in
   every shot. Look at a `--preview` of each one before going on.
5. **Animate in Three.js.** Load the GLBs and build the shots on the voiceover's timings. Look at one still per shot
   and run `audit.mjs`, and fix what they show before drawing all the frames.
6. **Render.** `render.mjs` does the edit too: a fast motion-blur whip on every cut, white captions of 2-5 words at about 69% of the height and never over
   a face, a soft music bed well under the voice, a whoosh on each cut. The music and effects are made in code, so there's nothing
   to license. End on the last line of the script. Then watch the whole video once with sound.

## Files

- `story.md` - the beat structure, the rules and a full example story
- `plan.md` - the example shot list for that story
- `scripts/` - the voice, model, animation and render scripts, copied into each new reel
