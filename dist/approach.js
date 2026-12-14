// Distances and speeds are compressed game units, not real orbital speeds.
export function approachStatus(altitude, speed, { star = false } = {}) {
  if (star)
    return {
      ready: false,
      label: 'NO LANDING SURFACE',
      reason: 'The Sun has no landing surface. Retreat before overheating.',
    };
  if (altitude > 14)
    return {
      ready: false,
      label: 'OUTSIDE LANDING RANGE',
      reason: 'Approach within 14 units of the surface, then brake below 8 units/s.',
    };
  if (speed > 8)
    return {
      ready: false,
      label: 'BRAKE · SPEED TOO HIGH',
      reason: 'Hold Space to brake below 8 units/s before starting descent.',
    };
  return { ready: true, label: 'APPROACH STABLE · E TO LAND', reason: 'Landing systems ready.' };
}
export function impactDamage(speed) {
  return Math.min(45, Math.max(0, speed - 12) * 0.22);
}
