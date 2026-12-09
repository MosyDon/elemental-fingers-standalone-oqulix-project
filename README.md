# Elemental Fingers — Rise of the Elemental Guardian

A webcam-based finger exercise game developed for the OQULIX internship in rehabilitation gaming. Play as a Spellweaver and reclaim three enchanted realms using one hand. Each spell gives a controlled finger movement an immediate, visible result.

The exercise objectives are to touch the thumb to each fingertip in turn, open and close the hand comfortably, release between repetitions, and coordinate two distinct movements in sequence. This game has no clinical validation as a medical assessment or treatment system. Its results describe play and exercise activity.

## Run locally

Use Node.js 24 with npm (verified with Node 24.6.0 and npm 11.6.2), a desktop browser, and a webcam. A first installation needs access to the npm registry. These commands run in Windows PowerShell from the project directory.

```powershell
npm.cmd ci
npm.cmd run dev
```

Open the local URL printed by Vite, usually [localhost:5173](http://localhost:5173/). Select **Start adventure** or **Practice**, choose your Spellweaver, and confirm the difficulty or practice guardian. Both characters have the same abilities. Copy the illustrated hand sign, choose **Enable camera & play**, and allow camera access. Keep one whole hand in view, with the palm generally facing the camera. Either hand works.

Enable **graphics acceleration** in Chrome or Edge and restart the browser if the setting changes. Tracking tries the GPU first and falls back to the CPU when GPU initialization fails. Camera access requires localhost or HTTPS.

## Choose an encounter

**Adventure** takes you through three battles in order. Read the enemy's incoming-attack warning, raise a barrier to block, and rest between victories. Health is restored for the next encounter. **Easy** gives longer warnings and basic attacks. **Medium** introduces more varied attacks and enemy armor in later encounters. **Hard** shortens warnings and adds a low-health enrage phase for the final boss.

| Encounter | Realm | What to watch for |
| --- | --- | --- |
| Thornling, Keeper of the Briars | The Forgotten Grove | Thorn Shot and Root Lash introduce the warning and barrier cycle. |
| Cinder Warden, the Emberbound Guardian | The Cinderwood | Cinderfall and Thorn Barrage, with Bark Armor and Burning Roots on higher difficulties. |
| Malakar, the Ash Sovereign | The Obsidian Citadel | Infernal Meteor and Abyssal Flame, with Obsidian Shield and Cataclysm on higher difficulties. |

**Practice** lets you select any of the three enemies as a training target. Neither side takes damage. Practice individual gestures or combinations at your own pace, then choose **End session** to review your repetitions.

## Cast with one hand

Hold a comfortable gesture until the game confirms it. A held gesture counts once. Release before repeating the same spell. Losing tracking pauses combat.

| Gesture | Spell | Effect |
| --- | --- | --- |
| Touch thumb to index fingertip | Fireball | Fire projectile |
| Touch thumb to middle fingertip | Water Blast | Water attack |
| Touch thumb to ring fingertip | Thunderbolt | Lightning attack |
| Touch thumb to little fingertip | Nature Strike | Root and vine attack |
| Open palm | Protective Barrier | Temporary shield against an incoming strike |
| Closed fist | Magic Charge | Readies the next elemental pair |
| Relax or release | Neutral | Gives the tracker a release between repetitions |

### Combine two elements

1. Close your fist until **Magic Charge** activates, then release.
2. Cast one elemental spell. The HUD identifies the stored element and shows the available combinations.
3. Release and cast a different elemental spell. The combination fires and consumes the charge. Either order works, and the stored element has no countdown.

| Elements | Combined spell |
| --- | --- |
| Fire + Water | Steam Explosion |
| Fire + Lightning | Plasma Strike |
| Water + Lightning | Thunderstorm |
| Water + Nature | Healing Bloom (restores up to 30 missing HP) |
| Fire + Nature | Wildfire |
| Lightning + Nature | Arcane Storm |

### Interface shortcuts

| Key | Action |
| --- | --- |
| P | Pause or resume the battle |
| B | Open or close the illustrated Spellbook |
| F | Enter or exit game fullscreen |
| M | Mute or restore audio at the saved volume levels |
| Escape | Dismiss the active dialog or let the browser exit fullscreen |

Shortcuts operate the interface. Spell casting always uses confirmed hand gestures. The battle toolbar also offers audio settings and webcam preview visibility. Closing the Spellbook preserves an existing manual or tracking pause.

## Results and camera privacy

The results screen shows time played and hand movements. Expand **Session details** to see the full breakdown, or choose **Download Session Report** after victory, defeat, or deliberately ending play. The local CSV contains a header and one session record with UTC start/end times, active exercise duration, character and mode, difficulty or Practice target, outcome, total and per-gesture repetitions, individual and combined attacks, blocks, enemies defeated, progress, damage, and healing. Pauses do not add exercise time. A fist or open palm can count as a confirmed repetition without counting as an elemental attack.

Webcam frames are processed locally. The game requests video only, records no footage, and uploads no camera frames or hand landmarks. Hiding the preview keeps tracking active. Character, mode, difficulty, Practice target, preview visibility, and audio settings use browser-local storage. Refreshing returns to the title. Download the report before leaving the results screen to retain a session record.

## Build and verify

```powershell
npm.cmd test
npm.cmd run typecheck
npm.cmd run build
npm.cmd exec -- vite preview
```

The build creates `dist/`. Open the local preview URL printed by Vite. Use a server at the site root because runtime asset paths begin with `/`.

Both development and production build commands run `scripts/runtime.mjs`. It copies the JavaScript loaders and WASM binaries from the **installed, locked** MediaPipe package into `public/wasm/`. Keep that generated directory out of Git. **Include `public/models/hand-v1.task` in Git**. The script does not generate or fetch the model. Artwork, fonts and audio are also supplied in `public/`; no media generation tools are needed to play or build.

For the optional Windows browser integration check, build first, then run `node scripts/browser-check.mjs --chrome` with desktop Chrome installed. The script uses Edge by default without that flag and accepts an executable path in `EDGE_BINARY`. It runs a local headless browser, checks the production interface and tests combat with simulated confirmed input. The separate physical acceptance run covered the real webcam.

**Diagnostic lab.** Append `/?lab` to the local origin, for example [localhost:5173/?lab](http://localhost:5173/?lab). Start the camera to inspect the 21 landmarks, handedness, tip gaps, joint angles, raw and confirmed gestures, rejections, repetition history and inference timing. Optional three-second labeled captures can be copied or downloaded as JSON. These exports contain hand measurements and should stay private.

## Implementation map

React and TypeScript drive the interface. Vite serves and bundles it. A single MediaPipe Hand Landmarker provides image and world landmarks. The classifier and confirmation gate turn observations into gesture events. The session reducer sends accepted events to combat, accumulates statistics, and exposes cues for Canvas 2D, CSS and Web Audio.

| Path | Responsibility |
| --- | --- |
| `src/entry.tsx`, `src/main.tsx`, `src/useCapture.ts` | Route selection, diagnostic lab and optional measurement exports |
| `src/tracker.ts`, `src/gestures.ts` | Camera lifecycle, inference, gesture geometry, confirmation and release |
| `src/game/useAdventure.ts`, `session.ts`, `sessionReport.ts` under `src/game/` | Connect tracking to play, manage session state and generate CSV |
| `src/game/combat.ts`, `src/game/encounters.ts` | Spells, elemental recipes, encounter rules and difficulty |
| `src/game/` presentation files | Screens, preferences, Spellbook, arena, effects, sound and styles |
| `public/` | Artwork, fonts, score, sound effects, model and license notices |
| `scripts/` | Runtime preparation, browser checks and optional audio generation |
| `tests/` | Gesture, combat, adventure, presentation and usability regressions |
| `package-lock.json` | Exact dependency versions and package integrity hashes |

## Credits and redistribution

- **MediaPipe.** Google MediaPipe Tasks Vision 1.1.0 declares Apache-2.0. The bundled full FP16 Hand Landmarker matches the upstream file byte-for-byte by SHA-256, `fbc2a30080c3c557093b5ddfc334698132eb341044ccee322ccf8bcf3607cde1`. Its model card lists Apache-2.0. [Model card and checksum](https://huggingface.co/litert-community/MediaPipe-HandLandmarker-Full) · [Apache license text](public/licenses/Apache-2.0.txt)
- **Typography.** Cinzel and Inter are bundled with the project authors’ copyright notices and SIL Open Font License 1.1 texts. [Cinzel notice](public/fonts/cinzel-OFL.txt) · [Inter notice](public/fonts/inter-OFL.txt)
- **Runtime libraries.** React, React DOM and Scheduler share Meta’s MIT notice, included in the build. Vite, TypeScript and other development dependencies retain their own package licenses on installation. The lockfile lists license identifiers for the resolved packages. [React family MIT notice](public/licenses/React-MIT.txt)
- **Artwork.** All twelve PNGs in `public/art/` carry embedded provenance metadata identifying ChatGPT/OpenAI and algorithmically generated media. The files include the characters, bosses, environments, grimoire and effect atlases. No separate artwork redistribution grant is supplied in this checkout.
- **Music and effects.** The four score loops and eighteen sampled spell/enemy cues have project synthesis sources. With Node and FFmpeg on PATH, run `node scripts/score.mjs` or `node scripts/spell-sounds.mjs` to regenerate the corresponding Ogg files. Additional feedback tones are synthesized in `src/game/audio.ts`.

The checkout contains no project-wide license grant for the game code or project-created assets. Confirm publication rights and the intended license with OQULIX before public release.

## Known limitations and acceptance

Tracking depends on camera visibility, lighting, finger occlusion and device performance. Use one hand at a time and keep the fingertips in frame. Browser checks with simulated events cannot measure physical recognition accuracy. The game has no account, saved campaign or clinical scoring.

At the development freeze, 49 automated tests, TypeScript validation, the production build and browser integration checks passed. The project owner also reported that all 13 final physical acceptance checks passed, including webcam play, combinations, fullscreen, audio, Spellbook, Magic Charge and CSV export.
