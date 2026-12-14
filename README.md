# Starfoundry · Odyssey Program · v10

Assemble a six-part lander at a Himalayan outpost, recover a lost satellite recorder and explore the Solar System. You can follow three story expeditions, take research contracts or fly to any world from the start of your first flight.

## Play

For the **single-file edition**, open the separately supplied `Starfoundry_v10_Play.html` in desktop Chrome or Edge. The game, model, fonts, textures and sound synthesis run offline. Use a keyboard, mouse and a browser with WebGL 2 and hardware acceleration.

For the **source edition**, extract the archive and open a terminal in the folder containing `package.json`. With Node.js 22 or newer, run

```sh
npm run dev
```

Open [localhost on port 8000](http://localhost:8000). Stop the local server with Ctrl+C. There is no install or build step. If you have Python instead of Node, use `py -m http.server 8000 --bind 127.0.0.1 --directory dist` on Windows or substitute `python3` for `py` on macOS and Linux. The source edition loads ES modules and a JSON terrain file over HTTP, so opening `dist/index.html` directly will fail.

## First flight

1. Choose **New expedition**. Walk forward with **W** to the gold workbench marker. Press **E** and click each of the six modules. Choose **Return to outpost**.
2. Follow the marker to the ship on the circular pad. Press **E** to launch.
3. Press **T** to track Echo One. Wait for the ship to line up. If the route bends around Earth, let it steer and leave boost off. Thrust with **W**, then hold **Space** to brake. Make the last few units with short taps. Inside 6 units and below 2 units/s, press **B** and hold position for six seconds.
4. Use **M** to select Earth. Fly toward it and watch the altitude and braking readout. Reach an altitude of 14 units or less at 8 units/s or slower, then press **E** to land. Approach the workbench and press **B** to deliver the recorder.

## Controls

| Input | Action |
| --- | --- |
| W A S D | Walk, drive the rover or thrust and strafe in flight |
| Drag the scene, scroll wheel | Look or steer, adjust chase distance |
| Shift, Space | Sprint or boost, jump on foot or apply braking thrust in space |
| E | Use the bench, board, land, deploy a probe, close its feed or depart |
| Q / R | Descend or ascend in flight and during atmospheric surveys |
| V / H | Switch camera, hide or restore instruments |
| I | Toggle assisted and inertial flight |
| M / G | Pause for the system map or galaxy view |
| [ / ] | Cycle destinations, including the mission objective |
| T | Toggle heading tracking. Dragging cancels tracking |
| F / B | Scan a sample, operate equipment or debrief |
| J / Esc | Open Mission control, pause or close a dialog |

**Assisted flight** starts each trip with automatic braking when you release thrust. **Inertial flight** preserves momentum as you turn. The Sun and planets pull on the ship, so the direction you face can differ from your direction of travel. Space overrides thrust in either mode. Choosing a destination turns the ship. You still control acceleration and braking. The stopping distance estimate assumes continuous braking and a clear path.

The speed display names its reference. Braking near a planet matches its motion. On final approach to Echo One it matches the satellite. Landing clearance checks speed relative to the planet. The flight computer leads moving targets in assisted mode and steers around an intervening globe when possible. Watch your approach, especially at high speed. The map freezes orbital motion while you choose a destination.

Press **H** during launch or descent for an unobstructed view. Press **H** again to restore instruments. Launch and entry are automatic. Press **Esc** to pause them.

## Fieldwork

| Destination | What to do |
| --- | --- |
| Mercury and Mars | Walk to survey sites in your suit. Switch Mercury between day and night or Mars between clear and dusty conditions. Stay within 6 m of Odyssey to replenish oxygen and suit power. |
| Venus | Drive a remote rover. The heat and pressure limit the survey window. |
| Jupiter, Saturn, Uranus and Neptune | Descend with a remote probe and scan the upper, middle and deep layers. |
| Sun | Watch the thermal load and turn back before the shield overheats. |
| Elysian, Cinder and Nivalis | Explore three fictional worlds beyond Neptune. |

A scan takes 2.4 seconds. Stay near the marker or within the selected atmospheric layer. Fieldwork and scans leave hazards active. Probe loss preserves transmitted samples, but a safe return objective requires closing the feed before the probe fails.

**Mission control** also offers First Outpost on Mars, The Silent Courier on Venus and seven research contracts. Story rewards arrive after debrief. Claim completed research contracts and spend credits on oxygen, thermal protection, probe reinforcement or mobility. The field journal keeps your discoveries.

## What changed in version 10

- All eleven planets travel around the Sun on tilted circular tracks. Echo One travels around Earth. The orbital clock drives map positions, moving collisions, instrument readings and the satellite mission.
- The position of the Himalayan outpost on the globe determines local sunlight. The sky and terrain change through twilight and night. Service lights illuminate the pad and workbench after sunset. Planetary shadows reduce direct sunlight and solar heating in space.
- On crewed flights the ship stays in view between the launch pad and orbit. A second camera renders the curved horizon while the local terrain recedes. Atmospheric entries use a glowing wake around the shield. Mercury and Nivalis use a cold approach. A remote mission still changes to an instrument feed.
- Flight checkpoints now include time, velocity, assist mode and guidance. The simulation pauses in both maps, dialogs and hidden tabs.

## Terrain and controls carried forward from version 9

- The Himalayan valley uses the supplied Ama Dablam relief with cliff, meadow, snow and gravel materials. The workbench, launch pad and service equipment have new geometry.
- Sun-facing planetary shading combines mapped terrain, Earth night lights, clouds and atmospheric edges. The sky uses a star map. See [image sources and licenses](dist/assets/credits.txt) for observation-based and illustrative maps.
- The explorer slows on slopes, collides with the lander and workshop, and jumps under local gravity. A speed-driven walk cycle bends the knees and aligns footfall audio with the stride. The follow camera moves closer when an obstacle blocks the view.
- Spaceflight adds optional inertial motion, selectable headings, braking distance and a forward camera. Takeoff and landing use engine plumes, moving gear, dust and exterior shots. Turn **Sound** on to hear cabin vibration, footsteps, atmospheric wind and warnings.

## Saves and performance

The game checkpoints assembly and discoveries and autosaves every eight seconds of active play. To continue, reopen the same file or server address in the same browser profile. Local-file storage depends on browser settings. Changing the file location, address, port or profile may hide a save. The standalone and served versions have separate browser storage. Version 10 reads v8 and v9 checkpoints at the original orbital positions if the browser can access the same save key. A newly downloaded HTML file may have its own storage. Starting over replaces the current expedition after confirmation.

Flight checkpoints retain position, heading, momentum, orbital time and target selection. Surface and probe checkpoints resume in orbit with completed objectives and samples. Partial tasks, current life-support levels and camera settings reset. Graphics preferences are stored separately.

Start with **Balanced**. For sharper imagery and shadows try **High**. If movement stutters, choose **Low** to reduce resolution and scenery and disable sun shadows. The Graphics panel shows frame rate and draw calls. Performance depends on your GPU and resolution.

## Simulation limits

Sizes, travel distances, speeds and survival times are compressed. Planet positions follow a scaled circular model. Inertial mode uses scaled inverse-square attraction outside each body. The ship crosses two matched 3D scenes during automatic ascent and descent. Exploration is limited to the modeled landing regions. The galaxy view is a stylized overview. Off-world terrain, weather scenarios and mission hardware are authored for the game. See [SCIENCE.md](SCIENCE.md) for the assumptions and references.

## Editing, tests and export

The readable game source lives in `dist/`. Start at `game.js` for scene changes and controls. Look in `pilot.js` and `avatar-motion.js` for movement, `flight-motion.js` for steering, `solar-system.js` for orbits, `passage.js` for the camera and scale transition, `daylight.js` for local sunlight, `orbital-view.js` for planetary rendering and `landscape.js` and `planet-scenes.js` for terrain. Styles are in `style.css` and `flight-deck.css`. Reload the page after edits.

Use `npm test` to run the automated suite. It covers movement, gravity, braking, cameras, transitions, survival, missions, saves, asset paths and the supplied character rig. The lifecycle test uses a mock renderer and checks satellite recovery from ten orbital phases, including an obstructed approach. Separately, browser checks used Chromium with software WebGL to render launches, atmospheric entry, landing, and the outpost through a day and night cycle, then exercise offline assembly and save recovery. These checks do not measure performance on your laptop.

To regenerate the standalone HTML after editing, run these optional commands from the project folder.

```sh
npm install --no-save esbuild@0.28.2
npm run export
```

The exporter writes `Starfoundry_v10_Play.html` to this folder. It embeds local assets and their credits. Only this optional export step needs esbuild.

The original character model, elevation samples and two landscape maps came with the supplied project. Their reuse rights have not been independently verified. Keep the [landscape credits](dist/assets/landscape-credits.txt), [Three.js license](dist/vendor/LICENSE), font licenses and [asset credits](dist/assets/credits.txt) with the project.
