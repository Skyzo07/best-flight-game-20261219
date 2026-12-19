# Aurora Skimmer — Coastal Ring Flight

A complete, original flight game for the desktop browser. Pilot the Aurora
Skimmer, a twin-engine sport jet, over a hand-built coastal island — sea and
sandy shore to the west, patchwork fields, a lit downtown, pine forest and
snow-capped peaks — thread eight glowing course rings against the clock, then
bring her home to a graded landing on Runway 36.

No build step, no network, no assets: plain static files under `game/`, drawn
by a small software-3D renderer on Canvas 2D, with synthesised WebAudio sound.

## How to play

Serve the folder and open it in a desktop browser:

```sh
python3 -m http.server 8080 --directory game
# then open the local address it prints
```

Or simply open `game/index.html` in Chrome.

| Control | Action |
| --- | --- |
| Mouse | Pitch and bank (bank to turn) |
| ← → ↑ ↓ (or A/D) | Roll and pitch |
| W / S, Shift / Ctrl, mouse wheel | Throttle |
| C | Cockpit ⇄ chase view |
| G | Landing gear |
| F | Flaps (lower stall speed, slower approach) |
| Space | Wheel brake on the ground |
| T | Restart on the runway for a takeoff |
| R | Restart airborne |
| P / Esc | Pause |
| H | Help overlay |
| M | Mute sound |

## The flight

- **Mission:** eight rings in order (the amber one is next; an arrow and the
  minimap point to it), three minutes on the clock, then land.
- **Flight model:** throttle, drag, gear/flap drag, pitch energy, banked
  turns, and a real stall — too slow and the nose drops until you recover.
- **Landing grade:** centreline, sink rate and touchdown speed are scored;
  gear-up, hard, fast or off-line arrivals end the flight, as does terrain.
- **Instruments:** compass tape with heading, speed and altitude tapes,
  artificial horizon, throttle and configuration panel, vertical speed,
  course minimap, and in cockpit view a lit six-gauge panel with warning
  lamps (GEAR / FLAP / STALL).
- **World:** projected terrain mesh with coast, beach, fields, city blocks
  with lit windows, pine trees, a coast road, drifting clouds, and a runway
  with threshold markings, centreline, edge and approach lights, apron,
  hangars and a control tower.
- Best score is kept in `localStorage`. Sound starts only after a key press
  or click, and M mutes it.

Screenshot scenes used for `screenshots/` are ordinary gameplay states:
`?shot=1` chase over the coast, `?shot=2` cockpit on approach, `?shot=3`
banking over the city, `?shot=4` short final. Normal play needs no parameters.

## Layout

- `game/index.html` — page shell
- `game/src/world.js` — island terrain, city, forest, rings, runway data
- `game/src/physics.js` — flight model, stall, ring and landing scoring
- `game/src/render.js` — software-3D renderer, aircraft and cockpit art
- `game/src/hud.js` — HUD instruments, minimap and screens
- `game/src/audio.js` — synthesised engine and chimes
- `game/src/main.js` — input, game state, mission flow
- `main.ts` — hands `game/` and `screenshots/` in with the dossier builder
- `vendor/makefun-game.ts` — the kit library, unchanged

## License

MIT — see `LICENSE`.
