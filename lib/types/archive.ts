import type {
  CompetitionPlayer,
  FixtureStatus,
  FrozenScoresFile,
  GroupId,
  KnockoutTieConfig,
  MatchdayMap,
  Stage,
  StandingRow,
  TournamentFixture,
} from './competition'

export interface ArchiveOutcome {
  /** `shared` when the finalists agreed to split the title instead of playing the final. */
  type: 'won' | 'shared'
  championIds: number[]
  note?: string
}

/**
 * Everything needed to rebuild a finished tournament's record without the live data files.
 * Written once by `npm run archive:tournament`; only its scores change afterwards, and only
 * while a gameweek is still provisional.
 */
export interface ArchiveSource {
  slug: string
  title: string
  name: string
  season: string
  edition: number
  archivedAt: string
  qualifyPerGroup: number
  outcome: ArchiveOutcome
  players: CompetitionPlayer[]
  matchdays: MatchdayMap[]
  fixtures: TournamentFixture[]
  knockoutTies: KnockoutTieConfig[]
  scores: FrozenScoresFile
}

export interface ArchiveManager extends CompetitionPlayer {
  /** Furthest stage reached. */
  reached: Stage
  champion: boolean
}

export interface ArchiveFixture extends TournamentFixture {
  homeScore: number | null
  awayScore: number | null
  winnerId: number | null
  draw: boolean
  status: FixtureStatus
}

export interface ArchiveTie {
  id: string
  stage: Exclude<Stage, 'group'>
  playerOneId: number | null
  playerTwoId: number | null
  playerOneAggregate: number | null
  playerTwoAggregate: number | null
  winnerId: number | null
  decidedByTiebreak: boolean
  status: FixtureStatus
  fixtureIds: string[]
}

export interface ArchiveAward {
  key: string
  title: string
  description: string
  managerIds: number[]
  value: string
  detail: string
}

/** The frozen, display-ready record of a finished tournament. Generated; do not edit by hand. */
export interface ArchiveRecord {
  slug: string
  title: string
  name: string
  season: string
  edition: number
  archivedAt: string
  firstGameweek: number
  lastGameweek: number
  /** Gameweeks whose scores FPL had not data-checked when this record was built. */
  provisionalGameweeks: number[]
  outcome: ArchiveOutcome
  managers: ArchiveManager[]
  matchdays: MatchdayMap[]
  fixtures: ArchiveFixture[]
  standings: Record<GroupId, StandingRow[]>
  ties: ArchiveTie[]
  awards: ArchiveAward[]
}
