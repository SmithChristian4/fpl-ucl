import type { FrozenScoresFile, FplGameweekScore } from '../lib/types/competition'
import archive from './frozen-scores.json'

export const frozenScoresFile = archive as FrozenScoresFile

/**
 * Confirmed archive for a gameweek. Provisional entries are skipped on purpose: until FPL
 * data-checks the gameweek the site keeps reading live scores rather than a stale snapshot.
 */
export function frozenArchiveForGameweek(gameweek: number) {
  const archived = frozenScoresFile[String(gameweek)]
  if (!archived || archived.provisional) return null
  return archived
}

export function committedScoresForGameweek(gameweek: number): FplGameweekScore[] | null {
  const archived = frozenArchiveForGameweek(gameweek)
  if (!archived?.scores.length) return null
  return archived.scores
}

export function committedFrozenGameweeks() {
  return Object.keys(frozenScoresFile)
    .map(Number)
    .filter((gameweek) => Number.isFinite(gameweek) && frozenArchiveForGameweek(gameweek)?.scores.length)
    .sort((left, right) => left - right)
}
