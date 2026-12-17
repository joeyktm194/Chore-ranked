// Gedeelde rank-logica voor server en client.

/** @typedef {{ key: string, name: string, min: number, color: string }} Tier */

/** @type {Tier[]} */
export const TIERS = [
  { key: 'brons', name: 'Brons', min: 0, color: '#C98A54' },
  { key: 'zilver', name: 'Zilver', min: 300, color: '#B9C4D4' },
  { key: 'goud', name: 'Goud', min: 800, color: '#E8B931' },
  { key: 'platinum', name: 'Platinum', min: 1600, color: '#4FD1C5' },
  { key: 'diamant', name: 'Diamant', min: 3000, color: '#8FA2FF' },
];

const DIVISIONS = ['III', 'II', 'I'];
const DIAMOND_STEP = 600;

/**
 * Bepaalt rank, divisie en voortgang op basis van totaalpunten.
 * @param {number} points
 */
export function rankFor(points) {
  let tierIndex = 0;
  for (let i = 0; i < TIERS.length; i++) if (points >= TIERS[i].min) tierIndex = i;
  const tier = TIERS[tierIndex];
  const next = TIERS[tierIndex + 1];
  const span = next ? next.min - tier.min : DIAMOND_STEP * 3;
  const divSize = span / 3;
  const into = points - tier.min;
  const divIndex = Math.min(2, Math.floor(into / divSize));
  const divStart = tier.min + divIndex * divSize;
  const divEnd = divStart + divSize;
  const isMax = !next && divIndex === 2;
  const progress = isMax ? 1 : Math.min(1, (points - divStart) / divSize);
  const nextLabel = isMax
    ? null
    : divIndex < 2
      ? `${tier.name} ${DIVISIONS[divIndex + 1]}`
      : `${next.name} ${DIVISIONS[0]}`;
  return {
    tier: tier.key,
    tierName: tier.name,
    tierIndex,
    division: DIVISIONS[divIndex],
    divisionIndex: divIndex,
    label: `${tier.name} ${DIVISIONS[divIndex]}`,
    color: tier.color,
    points,
    progress,
    toNext: isMax ? 0 : Math.ceil(divEnd - points),
    nextLabel,
  };
}

/**
 * Punten voor een afgeronde taak.
 * Snelheidsbonus: tot +50% van de basispunten. Volledige bonus bij de helft van de richttijd of sneller.
 * @param {{ points: number, timed: number|boolean, par_seconds: number|null }} task
 * @param {number|null} durationSeconds
 * @param {boolean} fromAssignment
 */
export function scoreFor(task, durationSeconds, fromAssignment) {
  const base = task.points;
  let speedBonus = 0;
  if (task.timed && task.par_seconds && durationSeconds != null && durationSeconds < task.par_seconds) {
    const ratio = Math.min(1, (task.par_seconds - durationSeconds) / (task.par_seconds * 0.5));
    speedBonus = Math.round(base * 0.5 * ratio);
  }
  const assignmentBonus = fromAssignment ? 5 : 0;
  return { base, speedBonus, assignmentBonus, total: base + speedBonus + assignmentBonus };
}
