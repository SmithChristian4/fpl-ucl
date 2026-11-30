import type { LeaguePick } from '../types/league'
import type { CataloguePlayer, LivePlayerStats } from '../types/squad'
import { liveCountingPicks } from './live'

/**
 * Competition score for a gameweek whose matches are all over but which FPL has not processed
 * yet. FPL only applies auto-subs and the vice-captain when it closes the gameweek, so they are
 * projected here from minutes played. House rules still apply: Bench Boost counts the starting
 * XI only and Triple Captain counts as a normal captain.
 */
export function projectedCompetitionPoints(
  picks: LeaguePick[],
  chip: string | null,
  live: Map<number, LivePlayerStats>,
  finishedByTeam: Map<number, boolean>,
  catalogue: Map<number, CataloguePlayer>,
) {
  const counting = liveCountingPicks(picks, chip, live, finishedByTeam, catalogue)
    .filter((pick) => chip !== 'bboost' || pick.position <= 11)
  return counting.reduce(
    (sum, pick) => sum + (live.get(pick.element)?.points ?? 0) * Math.min(pick.multiplier, 2),
    0,
  )
}
