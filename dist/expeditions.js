// Authored expeditions. Research goals are fictional; environmental readings
// come from the same representative planet scenarios as free exploration.
export const expeditions = [
  {
    id: 'echo',
    title: 'Echo One',
    region: 'Earth orbit',
    reward: 240,
    xp: 200,
    brief:
      'A silent research satellite still carries its last telemetry packet. Find it, match velocity, and bring the recorder home.',
    steps: [
      {
        kind: 'action',
        body: 'earth',
        mode: 'space',
        title: 'Recover the flight recorder',
        hint: 'Launch, follow the gold marker, then hold Space to brake. Press B within 6 units and below 2 units/s.',
        target: 'satellite',
        radius: 6,
        maxSpeed: 2,
        duration: 6,
        verb: 'Recover recorder',
        radio:
          'MISSION CONTROL / Echo One stopped answering. Approach slowly; a collision would destroy the recorder.',
      },
      {
        kind: 'arrival',
        body: 'earth',
        mode: 'earth',
        title: 'Bring the recorder to Earth',
        hint: 'Approach Earth below 8 units/s and press E to land.',
        target: 'earth',
        radio: 'ODYSSEY / Recorder secured. The packet survived. Bring it back to the workshop.',
      },
      {
        kind: 'action',
        body: 'earth',
        mode: 'earth',
        title: 'Debrief at the workbench',
        hint: 'Walk to the workbench and press B to deliver the recorder.',
        target: 'workbench',
        radius: 5,
        maxSpeed: 0.35,
        duration: 2.5,
        verb: 'Deliver recorder',
        radio: 'MISSION CONTROL / Touchdown confirmed. We are ready to examine the recorder at the bench.',
      },
    ],
    conclusion: 'Echo One recovered. Its navigation fault is now a training case for the next expedition.',
  },
  {
    id: 'outpost',
    title: 'First Outpost',
    region: 'Mars',
    reward: 360,
    xp: 300,
    brief:
      'Build a surface monitoring station, compare it with a sediment sample, and return with your field notes.',
    steps: [
      {
        kind: 'arrival',
        body: 'mars',
        mode: 'surface',
        title: 'Make a controlled Mars landing',
        hint: 'Fly to Mars. Within 14 units, brake below 8 units/s and press E.',
        target: 'mars',
        radio:
          'MISSION CONTROL / The delta survey needs an instrument on the ground. Watch your approach speed.',
      },
      {
        kind: 'action',
        body: 'mars',
        mode: 'surface',
        title: 'Deploy the weather station',
        hint: 'Reach the gold marker. Stand still and press B to unfold and calibrate the instrument.',
        target: 'station',
        radius: 4,
        maxSpeed: 0.35,
        duration: 7,
        verb: 'Deploy station',
        radio:
          'ODYSSEY / Landing site secure. Carry the station to the marked position; calibration needs a steady platform.',
      },
      {
        kind: 'scan',
        body: 'mars',
        mode: 'surface',
        title: 'Sample the layered sediments',
        hint: 'Follow the gold marker to layered sediments and press F. Keep enough oxygen for the walk back.',
        target: 'sediments',
        sample: 'mars:0',
        radio:
          'MISSION CONTROL / Station is transmitting. Now collect the nearby sediment reading. Ancient water is a question for evidence, not a life detection.',
      },
      {
        kind: 'departure',
        body: 'mars',
        mode: 'space',
        title: 'Return safely to orbit',
        hint: 'Return to Odyssey, refill at the umbilical, and press E to launch.',
        target: 'ship',
        radio: 'ODYSSEY / Sample logged. Return to the ship before your suit reserves run low.',
      },
      {
        kind: 'action',
        body: 'earth',
        mode: 'earth',
        title: 'Deliver the Mars field report',
        hint: 'Fly home, land on Earth, then press B at the workbench.',
        target: 'workbench',
        radius: 5,
        maxSpeed: 0.35,
        duration: 3,
        verb: 'Deliver field report',
        radio:
          'MISSION CONTROL / The station can operate remotely. Bring the field report to the Earth workshop.',
      },
    ],
    conclusion:
      'Mars station online. Your observations establish a baseline for future expeditions; they do not demonstrate life.',
  },
  {
    id: 'courier',
    title: 'The Silent Courier',
    region: 'Venus · remote robotics',
    reward: 420,
    xp: 360,
    brief:
      'A failed lander has one recoverable memory core. Reach it with a robotic rover, restore the data link, and leave before your instruments fail.',
    steps: [
      {
        kind: 'arrival',
        body: 'venus',
        mode: 'probe',
        title: 'Deploy the robotic rover',
        hint: 'Approach Venus slowly and press E. Your crew stays in orbit.',
        target: 'venus',
        radio:
          'MISSION CONTROL / No crewed surface landing. Send the rover; the lander signal is weak but still there.',
      },
      {
        kind: 'action',
        body: 'venus',
        mode: 'probe',
        title: 'Repair the lander data link',
        hint: 'Drive to the gold marker and press B. Hold position for the link repair; heat continues damaging the rover.',
        target: 'lander',
        radius: 4,
        maxSpeed: 0.35,
        duration: 8,
        verb: 'Restore data link',
        radio:
          'ODYSSEY / Rover feed established. Recover the core before heat and pressure exhaust its operating window.',
      },
      {
        kind: 'scan',
        body: 'venus',
        mode: 'probe',
        title: 'Validate the pressure record',
        hint: 'Drive to the pressure sample marker and press F to compare the recovered data.',
        target: 'pressure',
        sample: 'venus:2',
        radio:
          'MISSION CONTROL / Memory core received. Take one pressure sample to check the recovered instrument record.',
      },
      {
        kind: 'departure',
        body: 'venus',
        mode: 'space',
        title: 'Close the feed with the rover intact',
        hint: 'Press E while the rover still has integrity and power. Losing the rover does not complete this stage.',
        target: null,
        radio: 'ODYSSEY / Verification complete. Close the feed now, while the rover is still responding.',
      },
      {
        kind: 'action',
        body: 'earth',
        mode: 'earth',
        title: 'Debrief the rescue at Earth',
        hint: 'Land on Earth and press B at the workbench.',
        target: 'workbench',
        radius: 5,
        maxSpeed: 0.35,
        duration: 3,
        verb: 'Deliver recovered data',
        radio: 'MISSION CONTROL / Data rescue complete. Return to the workshop for debrief.',
      },
    ],
    conclusion:
      'Courier data archived. The robotic recovery saved the record without putting a crew on the Venusian surface.',
  },
];

export function restoreExpeditions(raw = {}) {
  const records = Object.fromEntries(
    expeditions.map((m) => {
      const r = raw?.records?.[m.id],
        stage = Number.isInteger(r?.stage) ? Math.max(0, Math.min(m.steps.length, r.stage)) : 0;
      return [m.id, { stage, rewarded: stage === m.steps.length && r?.rewarded === true }];
    }),
  );
  const active =
    raw?.active === null ? null : expeditions.some((m) => m.id === raw?.active) ? raw.active : 'echo';
  return { active, records };
}
export function activeStep(book) {
  const mission = expeditions.find((m) => m.id === book.active);
  if (!mission) return null;
  const record = book.records[mission.id];
  return { mission, record, step: mission.steps[record.stage] ?? null };
}
export function selectExpedition(book, id) {
  if (!expeditions.some((m) => m.id === id)) return false;
  book.active = id;
  return true;
}
// Only the tracked mission can advance. Return events require a living crew
// and, for remote missions, an intact probe. Replaying a step never pays twice.
export function recordExpeditionEvent(book, event) {
  const a = activeStep(book);
  if (!a?.step) return null;
  const s = a.step;
  if (event.kind !== s.kind || event.body !== s.body || event.mode !== s.mode || event.safe === false)
    return null;
  if (s.kind === 'action' && (event.mission !== a.mission.id || event.stage !== a.record.stage)) return null;
  if (s.kind === 'scan' && event.sample !== s.sample) return null;
  a.record.stage++;
  return {
    mission: a.mission,
    step: a.mission.steps[a.record.stage] ?? null,
    complete: a.record.stage === a.mission.steps.length,
  };
}
export function collectExpeditionReward(book, career) {
  const a = activeStep(book);
  if (!a || a.step || a.record.rewarded) return false;
  a.record.rewarded = true;
  career.credits += a.mission.reward;
  career.xp += a.mission.xp;
  return true;
}
export function actionStatus(step, context) {
  if (!step || step.kind !== 'action') return { ready: false, reason: 'Follow the current objective.' };
  if (context.body !== step.body || context.mode !== step.mode) return { ready: false, reason: step.hint };
  if (context.distance > step.radius)
    return {
      ready: false,
      reason: `Move within ${step.radius} ${step.mode === 'space' ? 'units' : 'm'} of the objective.`,
    };
  if (context.speed > step.maxSpeed)
    return {
      ready: false,
      reason:
        step.mode === 'space'
          ? 'Hold Space to brake below 2 units/s.'
          : 'Stop moving to work on the instrument.',
    };
  if (context.grounded === false) return { ready: false, reason: 'Land on your feet before working.' };
  return { ready: true, reason: step.verb };
}
export function tickFieldTask(task, book, context, dt) {
  const a = activeStep(book);
  if (!a || task.mission !== a.mission.id || task.stage !== a.record.stage)
    return { cancelled: true, reason: 'Objective changed.' };
  const status = actionStatus(a.step, context);
  if (!status.ready) return { cancelled: true, reason: status.reason };
  task.elapsed += Math.max(0, Math.min(0.1, dt));
  return { complete: task.elapsed >= a.step.duration, progress: Math.min(1, task.elapsed / a.step.duration) };
}
