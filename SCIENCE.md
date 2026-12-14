# Planetary experience: facts and game models

This release targets representative environments and survival, not live orbital positions or weather. The Earth outpost blends elevation samples from the Ama Dablam region with an authored valley. Off-world landing sites use generated terrain. Suit/probe capabilities, timers and mission markers are game inventions.

| World | Scientific basis | Implementation and limits |
|---|---|---|
| Mercury | Almost airless; heavily cratered; extreme day/night surface temperatures. | Craters and scarps, black sky, direct sunlight, terrain shadow and separate 430 C sunlit / -180 C night ground-temperature scenarios. Changing the survey scenario keeps the explorer in place. The lighting is selected manually. Shadow reduces incident thermal load; it does not instantaneously cool the ground. |
| Mars | Thin, non-breathable carbon-dioxide atmosphere; cold terrain, dust and evidence of past water. | Dunes, layered rocks and basalt; clear / dust-storm visibility scenarios. Selected local temperatures -55 C and night reference -100 C are not global extremes. 0.006 bar is a representative surface pressure; actual conditions vary. Dust affects visibility, not implausibly strong force on the explorer. |
| Venus | Hot, dense atmosphere and dim rocky volcanic terrain. | Remote robotic survey only. Representative 464 C and 92 bar conditions. Heat/pressure damage the instrument; they do not expose the orbiting crew. Mobility, repeated deployment, communication and probe life are simplified. |
| Jupiter / Saturn | Deep hydrogen/helium atmospheres, cloud bands, storms; no solid walking surface. | Remote atmospheric probe and suspended cloud layers. No fictional station, platform or solid ground. |
| Uranus / Neptune | Ice giants with gaseous outer atmospheres; no accessible solid ground; methane influences appearance. | Distinct haze and moving clouds, with stronger visual motion at Neptune. Colors are illustrative rather than calibrated observations. |

Giant-planet starting temperatures refer to representative atmospheric levels around one bar. Depth units are not kilometres. Pressure follows exp(depth / 24); temperature increases by four degrees per game depth unit. These are expressly illustrative profiles, not measured vertical soundings. Wind values are selected scenarios, not live telemetry or universal planetary maxima. Radiation descriptions give qualitative context only, not a dosimeter reading or an acute radiation-death prediction.

Space temperatures display the regulated cabin, not a fictitious ambient temperature of vacuum. Stellar proximity still increases shield thermal stress. Surface suit power supports temperature regulation. Oxygen drains faster when sprinting; a ship umbilical recharges oxygen and power nearby. Damage rates, oxygen duration, recharge and thermal responses are compressed for gameplay. A procedural suit shell is a visual approximation, not an engineered pressure suit. Gravity-scaled jumps are retained.

Probe loss returns control to the orbiting crew and retains transmitted samples. An atmospheric probe is not actually retrieved by pressing E; that action closes the remote feed. Markers and the instrument are mission equipment invented for the game.

## Primary references

- Mercury: https://science.nasa.gov/mercury/facts/
- Mars: https://science.nasa.gov/mars/facts/
- Venus: https://science.nasa.gov/venus/venus-facts/
- Jupiter: https://science.nasa.gov/jupiter/jupiter-facts/
- Saturn: https://science.nasa.gov/saturn/facts/
- Uranus: https://science.nasa.gov/uranus/facts/
- Neptune: https://science.nasa.gov/neptune/neptune-facts/
- Atmospheric reference temperatures: https://science.nasa.gov/resource/solar-system-temperatures/

Elysian, Cinder and Nivalis remain explicitly fictional. No confirmed extraterrestrial life is claimed.


## Orbit and lighting

The game uses circular tracks tilted about their starting radius in a compressed system. For path radius r in game units, angular rate is sqrt(260 / r³) radians per active game second. Earth travels one unit per second and completes a circuit in about 27 minutes. The orbital model uses a deliberately slower rate than the ship’s scaled gravity would produce. Initial phases, axial rotation speeds and planetary distances are gameplay choices. The game does not compute real ephemerides, mutual perturbations or transfer windows.

The game places the outpost near 27.9° N, 86.8° E on the globe and projects the direction to the Sun onto its local horizon. It models twilight and activates pad lighting when the sun is low. The altitude profile guides the transition from local terrain into a rotating planet view. Atmospheric haze, apparent curvature and the plasma effect are illustrative.

Each globe rotates, with illumination directed toward the central Sun. Earth combines day, night and cloud maps. Atmospheric glow, ring shading and surface weather are visual approximations. See [asset credits](dist/assets/credits.txt) for map sources.

In inertial mode, each moving body contributes acceleration toward its center with a magnitude proportional to its gameplay surface gravity times the square of its radius divided by distance squared. The controller caps this acceleration inside the body's radius. The ship coasts between thrust inputs. Active braking overrides gravity to match a nearby reference velocity. A moving-frame sweep checks collisions. A geometric penumbra model reduces the direct heating rate behind a planet. Assisted flight uses automatic counter-thrust. These settings do not predict real transfer trajectories.

## Expedition and flight abstractions

Echo One, the Mars monitoring station and Courier lander are fictional mission hardware.
Their data and radio dialogue are authored game content, not real recovered telemetry.
The Mars task compares observations; its completion does not claim a biological discovery.
Echo One follows a scripted circular track relative to the moving Earth. The contact distance and speed are checked against the current position and velocity of the satellite.

Approach speed limits, braking assistance, collision damage, extraction distances and task
durations are gameplay choices. Atmospheric entry glow is cinematic, not a reentry heating
calculation. The camera matches the local and orbital scenes at a virtual height of 168 m. Landing is guided and uses a finite terrain patch.
Venus probe endurance has been rebalanced to allow the authored route; this is not a forecast
of a real rover's lifetime. Space audio represents transmitted cabin/suit vibration, while
wind is restricted to atmospheric environments. No sound propagation through vacuum is simulated.
