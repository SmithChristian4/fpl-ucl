import type { MatchdayMap, Stage } from '../lib/types/competition'

/** FPL Gameweek of Matchday 1. The rest of the tournament follows on consecutive gameweeks. */
export const FIRST_GAMEWEEK = 13

const rounds: Array<{ stage: Stage, label: string, leg?: 1 | 2 }> = [
  { stage: 'group', label: 'Matchday 1' },
  { stage: 'group', label: 'Matchday 2' },
  { stage: 'group', label: 'Matchday 3' },
  { stage: 'group', label: 'Matchday 4' },
  { stage: 'group', label: 'Matchday 5' },
  { stage: 'group', label: 'Matchday 6' },
  { stage: 'round-of-16', label: 'Round of 16 · Leg 1', leg: 1 },
  { stage: 'round-of-16', label: 'Round of 16 · Leg 2', leg: 2 },
  { stage: 'quarter-final', label: 'Quarter-final · Leg 1', leg: 1 },
  { stage: 'quarter-final', label: 'Quarter-final · Leg 2', leg: 2 },
  { stage: 'semi-final', label: 'Semi-final · Leg 1', leg: 1 },
  { stage: 'semi-final', label: 'Semi-final · Leg 2', leg: 2 },
  { stage: 'final', label: 'Final' },
]

export const matchdays: MatchdayMap[] = rounds.map((round, index) => ({
  matchday: index + 1,
  fplGameweek: FIRST_GAMEWEEK + index,
  ...round,
}))

export function matchdayByNumber(matchday: number) {
  return matchdays.find((entry) => entry.matchday === matchday)
}

export function matchdayByGameweek(gameweek: number) {
  return matchdays.find((entry) => entry.fplGameweek === gameweek)
}

export const groupMatchdays = matchdays.filter((entry) => entry.stage === 'group')
