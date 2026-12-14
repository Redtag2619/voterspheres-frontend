import { publicRankings } from './publicPowerRankings.js';

export function rankingsForCycle(payload, cycle) {
  const rows = publicRankings(payload);
  if (rows.some(row => Number(row.cycle) !== Number(cycle))) {
    throw new Error('The rankings response does not match the selected election cycle. Refresh or try again.');
  }
  return rows;
}
