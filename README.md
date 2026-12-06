# Astralith

Desktop 3D browser game built with locally vendored Three.js 0.170.0. Start in a Himalayan workshop, assemble six spaceship components, board, fly freely through a shared solar system, land on terrestrial worlds, scan environments and survive heat, pressure and oxygen hazards. Three explicitly fictional worlds sit beyond Neptune at compressed gameplay distances; G opens a stylized galaxy view.

## Run locally

Use Node 20+ for tests: `npm test`.
Serve `dist/` with a static HTTP server (for example `python -m http.server 8000 --directory dist`) and open http://localhost:8000. Do not open index.html using file://. Requires desktop keyboard/mouse, a modern browser with WebGL 2 and hardware acceleration. No dependency install or build is needed.

## Controls

- WASD: walking; mouse drag: camera orbit; Space: gravity-scaled jumping; Shift: sprint/boost.
- E: use nearby workbench, board ship, land, or return to orbit.
- M: paused whole-system overview; G: paused Milky Way view; F: scan a surface or floating station.
- In space drag to steer freely, W/S thrust, A/D strafe, Q/R vertical flight. Shift boosts; hold Space to brake. Landing requires altitude ≤14 and speed ≤8 compressed world units/s.
- B: operate expedition equipment / debrief. J: Mission Control. Esc: pause. Field journal and help buttons are always available.

Install all six modules from the workbench. Ship assembly requires proximity to the table; boarding requires proximity to the ship. On other worlds, return to the ship before leaving. Venus and all gas/ice giants now use remote instruments. No giant-planet station or solid walking surface remains. The crew stays in orbit; losing a probe retains transmitted samples. The Sun is approach-only. The cabin restores oxygen; Earth restores health. Death returns you to Earth with assembled modules and journal entries retained. Local browser saving checkpoints assembly, takeoff, scans and active flight every eight seconds. In-space position and orientation are restored; hazard meters are not persisted.

## Scope and science

This is a prototype, not an astrophysics simulator or a complete Milky Way simulation. Sizes, distances, flight speeds, hazards and survival rates are compressed for play. Procedural textures are stylized. Ship modules are fixed, not freely engineered. All planets coexist in one continuous flight scene; landing enters a local surface or station scene. There is no seamless spherical descent, orbital mechanics, multiplayer or real-time ephemeris. Planet positions stay fixed; globe rotation is animated. The current thermal model illustrates distance-dependent stellar flux and finite protective capacity, not thermodynamic equilibrium. Planetary temperature values are representative; giant values refer to atmospheric levels. Earth uses a local 18 C outpost climate.

NASA references:
- https://science.nasa.gov/resource/solar-system-temperatures/
- https://science.nasa.gov/solar-system/planets/

No extraterrestrial life is asserted as confirmed. Elysian, Cinder and Nivalis and their life descriptions are fictional.

## Assets

The supplied `3d-person.zip` provided the embedded GLB character. Parent-space quaternion aiming corrects the arms-down idle pose. Procedural coordinated arm/leg motion handles walking, running and bent-knee jumps. Tests use the actual supplied bone hierarchy. The supplied Trekora project provided terrain.js, Ama Dablam height samples and meadow/bedrock textures. Original landscape credit text is retained in dist/assets/landscape-credits.txt. User-provided asset reuse permissions have not been independently established. Three.js's MIT license is in dist/vendor/LICENSE. Ship, workbench, vegetation, rocks, sky, planets and galaxy visuals are generated in code.

## Validation

Run `npm test` for environment, progression, expedition, transit, flight, model and supplied-rig tests. The main-game lifecycle test runs the actual orchestration against a fake renderer/DOM; it verifies wiring and saved progress, not pixels. The remote preview browser reports WebGL disabled; actual GPU rendering and end-to-end interactive play were not verified in that browser.

## Environment update

See SCIENCE.md for sources and modelling limits. Mercury and Mars have distinct generated landforms, local survey sites and optional night/dust scenarios. A procedural EVA suit shell covers the supplied character. Oxygen, suit power and thermal stress are managed during EVA; return to the ship umbilical to recharge. Venus uses a remote lander and gas/ice giants use cloud probes. Q/R change atmospheric survey depth, F records samples near markers or across three cloud layers, E ends the remote feed. Scenarios, timers and probe technology are illustrative, not live feeds or engineering predictions.

## Mission and movement update

J opens Mission Control. Seven contracts award credits and XP once; ranks advance from Cadet to Pathfinder. Four upgrade lines (oxygen, thermal insulation, probe reinforcement and mobility) each have three levels and persist locally. Contracts can be tracked in any order without locking planets. Surface/probe samples must be followed by a safe return for the applicable contract. Probe failure does not count as a safe extraction. Existing saves receive default career fields.

F starts a 2.4-second scan. Leaving its position/layer interrupts it; environmental hazards continue. Scans use HUD feedback instead of automatically opening the journal. Arrival/departure sequences use exterior cameras, engine flames and a fade at the local-scene switch. They take eight seconds for arrival and six for departure (remote-feed close 2.4); Esc pauses them. Descent still switches to an instanced local scene, not a seamless spherical world.

Walking accelerates and decelerates; turning eases towards movement. Animation blends between idle, walking, running and jumping, with knee compression on touchdown. Holding Space no longer repeatedly triggers jumps. GPU visual/play-feel testing remains unavailable in the remote browser because WebGL is disabled.

### Movement refinement
Walking now uses a wider stance, forward-bending knees with trailing lower legs,
stronger opposing arm swings, and a stride cadence driven by movement speed.
Walking/sprinting speeds are 2.6/5.5 world units per second before boot upgrades.
Flight uses assisted acceleration and automatic braking when controls are released,
smoothed heading changes, turn banking, and a damped chase camera. This is an
accessible flight controller, not a simulation of orbital inertia.
Rig trajectory and flight-controller regression tests run with `npm test`.
Visual playtesting remains necessary: the development browser has no WebGL support.

### Terrain and arrival detail
Mercury, Mars and Venus use generated mineral color, bump and roughness maps on
terrain and rocks. Surface geometry and collision elevations remain unchanged.
Crewed arrivals use an eight-second cinematic with a 42-unit powered descent,
final braking, altitude readout, low dust arcs, settling motion and engine shutdown.
Scene switching is still hidden by a fade; this is not seamless orbital-to-surface
rendering. Engine plumes also appear while flight controls are held.
Visual playtesting remains necessary; automated tests do not verify appearance.

### Detailed models and adjustable graphics
The Odyssey model now has a paneled pressure hull, window band, insulated tanks,
open engine bells, cooling rings, radiators, an access ladder and retracting legs.
Static parts are batched by material; the six assembly modules remain independent.
The EVA suit follows the supplied character's skeleton, with a gold visor,
articulated limbs, backpack, hoses, gloves and boots. Walking still uses procedural
animation; no motion-capture clips have been added.

Open **Graphics** in the top bar. Presets apply immediately and persist separately
from expedition saves. Balanced is the default for the requested integrated-GPU
laptop target; Low trades resolution and shadows for lower rendering cost.

| Setting | Low | Balanced | High |
| --- | --- | --- | --- |
| Pixel ratio cap | 0.8 | 1.25 | 1.75 |
| Sun shadow map | Disabled | 1024 | 2048 |
| Surface grid subdivisions | 90 | 140 | 180 |
| Scenery / particles | Reduced | Moderate | Full |

These settings are performance controls, not FPS guarantees. Trees and surface
rocks use instancing, while static spacecraft details use material batching.
Reflections are generated lighting approximations, not ray tracing. Procedural
models, textures and planet atmospheres are artistic, not photographic scans.
The Graphics panel reports FPS and draw calls. Mission state, probe position and
survey sites survive quality switching. Existing expedition saves remain valid.

Validation includes geometry budgets, rig transforms, gear motion and quality
switching tests. Offline model renders checked silhouettes and revealed a cockpit
surface overlap that was corrected. They do not represent browser performance or
final in-game lighting. Live WebGL playtesting remains unavailable in the current
cloud browser; test movement, landing and presets on the target laptop.


### Expeditions and controlled approaches

Three authored expeditions now sit above the research contracts in **Mission Control (J)**.
All worlds remain open; tracking an expedition adds a gold waypoint and a current-stage hint.
Selecting a research contract switches tracking back to the original contract system.

| Expedition | Play sequence | Reward |
| --- | --- | --- |
| Echo One | Build/launch, approach the silent satellite, brake below 2 units/s within 6 units, recover its recorder with B, land on Earth, debrief with B at the workbench | 240 credits / 200 XP |
| First Outpost | Land on Mars, unfold/calibrate a physical station with B, scan layered sediments with F, launch safely, return to Earth for debrief | 360 credits / 300 XP |
| The Silent Courier | Deploy the Venus rover, restore a damaged lander link with B, verify a pressure sample with F, close the feed before rover failure, debrief on Earth | 420 credits / 360 XP |

Fieldwork takes time. Movement, jumping, changing the tracked objective or leaving the scene
interrupts it. Hazards continue during fieldwork; modal dialogs pause the game. Previously
recorded samples may be rescanned for a story objective. Probe failure preserves transmitted
records but does not satisfy a safe-departure objective. Redeploy a probe and close its feed
safely to retry that stage. Debrief awards each expedition once, and progress/radio history
survive reloads alongside existing career saves. In-progress timers are not checkpointed.
Surface checkpoint resume still places the crew in orbit, so an unfinished surface objective
requires another descent. Completed stages remain completed.

Space now displays speed, altitude and landing clearance. **Space overrides thrust to brake**;
E begins descent only within 14 units and at or below 8 units/s. High-speed impacts damage the
ship instead of acting as a free brake. The exterior approach moves toward the planet before
the existing fade/local descent. Atmospheric entry glow is an artistic effect; the scale and
flight controller remain game abstractions. Landing has not become a seamless spherical world.

Turn on **Sound** for procedural cabin engine vibration, suit footsteps, atmospheric wind and
low-oxygen/heat/integrity alarms. Airless locations have no wind. Thermal stress brightens the
heat shield and produces a pulsing screen warning. Audio silences when paused or viewing maps.
The Venus rover damage balance permits the rescue route without mandatory upgrades, but its
operating window is finite; equipment upgrades still improve the margin.

Mission props are batched by material and use no extra texture downloads or postprocessing.
Low/Balanced/High graphics remain available. Live animation quality, audio mix, HUD placement
and frame rate still need a real WebGL laptop check; automated tests cannot establish these.
#   A s t r a l i t h  
 