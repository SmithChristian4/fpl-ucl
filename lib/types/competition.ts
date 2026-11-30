export type GroupId = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H'

export type Stage =
  | 'group'
  | 'round-of-16'
  | 'quarter-final'
  | 'semi-final'
  | 'final'

export type FixtureStatus = 'scheduled' | 'live' | 'provisional' | 'final'

export interface CompetitionPlayer {
  id: number
  name: string
  fplId: number
  group: GroupId
}

export interface MatchdayMap {
  matchday: number
  fplGameweek: number
  stage: Stage
  label: string
  leg?: 1 | 2
}

export interface TournamentFixture {
  id: string
  stage: Stage
  group?: GroupId
  matchday: number
  fplGameweek: number
  homeId: number
  awayId: number
  leg?: 1 | 2
}

export interface KnockoutTieConfig {
  id: string
  stage: Exclude<Stage, 'group'>
  playerOneId: number | null
  playerTwoId: number | null
  firstLegFixtureId: string
  secondLegFixtureId?: string
}

export interface FplGameweekScore {
  managerId: number
  fplId: number
  gameweek: number
  points: number
  transferCost: number
  netPoints: number
  available: boolean
  frozen?: boolean
}

export interface FplEventState {
  id: number
  name: string
  isCurrent: boolean
  isNext: boolean
  finished: boolean
  dataChecked: boolean
  deadlineTime: string | null
}

export interface FixtureResult {
  fixtureId: string
  homeScore: number | null
  awayScore: number | null
  winnerId: number | null
  loserId: number | null
  draw: boolean
  status: FixtureStatus
}

export interface StandingRow {
  playerId: number
  played: number
  won: number
  drawn: number
  lost: number
  pointsFor: number
  pointsAgainst: number
  difference: number
  points: number
  position: number
  qualifyingZone: boolean
  eliminated: boolean
}

export interface KnockoutTieResult {
  tieId: string
  playerOneId: number | null
  playerTwoId: number | null
  playerOneAggregate: number | null
  playerTwoAggregate: number | null
  winnerId: number | null
  status: FixtureStatus
  decidedByTiebreak: boolean
}

export type QualificationStatus = 'qualified' | 'contention' | 'eliminated'

export interface QualificationLine {
  playerId: number
  status: QualificationStatus
  qualifyCount: number
  scenarioCount: number
  message: string
}

export interface GroupScenarios {
  group: GroupId
  remainingFixtures: number
  enumerated: boolean
  placeholder?: string
  lines: QualificationLine[]
}

export interface FrozenGameweekArchive {
  frozenAt: string
  /**
   * True when the scores were taken before FPL data-checked the gameweek.
   * The website ignores provisional entries and keeps reading FPL; only the
   * scripts use them, and `npm run weekly` replaces them once FPL confirms.
   */
  provisional?: boolean
  scores: FplGameweekScore[]
}

export type FrozenScoresFile = Record<string, FrozenGameweekArchive>
