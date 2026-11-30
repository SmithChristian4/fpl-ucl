import type {
  CompetitionPlayer,
  FixtureResult,
  FplEventState,
  FplGameweekScore,
  FrozenScoresFile,
  GroupId,
  KnockoutTieConfig,
  KnockoutTieResult,
  StandingRow,
  TournamentFixture,
} from '../types/competition'
import { resolveKnockoutTie, type KnockoutGoals } from './knockout'
import { determineFixtureResult } from './results'
import { standingsForGroup } from './tiebreakers'

export interface TournamentInput {
  players: CompetitionPlayer[]
  fixtures: TournamentFixture[]
  knockoutTies: KnockoutTieConfig[]
  scores: FrozenScoresFile
  qualifyPerGroup: number
  /** Goals for ties that are level on aggregate, keyed by tie id. */
  goalsByTie?: Map<string, KnockoutGoals[]>
}

export interface ResolvedTournament {
  events: Map<number, FplEventState>
  results: FixtureResult[]
  standings: Record<GroupId, StandingRow[]>
  ties: KnockoutTieResult[]
}

/**
 * A frozen gameweek is treated as confirmed, a provisional one as finished but unchecked,
 * so fixture statuses read the same way they do on the live site.
 */
export function eventsFromFrozenScores(scores: FrozenScoresFile) {
  const events = new Map<number, FplEventState>()
  for (const [key, archive] of Object.entries(scores)) {
    const id = Number(key)
    if (!Number.isFinite(id) || !archive?.scores.length) continue
    events.set(id, {
      id,
      name: `Gameweek ${id}`,
      isCurrent: false,
      isNext: false,
      finished: true,
      dataChecked: !archive.provisional,
      deadlineTime: null,
    })
  }
  return events
}

export function groupsFromPlayers(players: CompetitionPlayer[]) {
  const groups = {} as Record<GroupId, number[]>
  const ordered = [...new Set(players.map((player) => player.group))].sort()
  for (const group of ordered) {
    groups[group] = players.filter((player) => player.group === group).map((player) => player.id)
  }
  return groups
}

/** Works a tournament out from committed scores alone: no FPL calls, no clock. */
export function resolveTournament(input: TournamentInput): ResolvedTournament {
  const events = eventsFromFrozenScores(input.scores)
  const scoreMap = new Map<string, FplGameweekScore>()
  for (const archive of Object.values(input.scores)) {
    for (const score of archive?.scores ?? []) {
      scoreMap.set(`${score.managerId}:${score.gameweek}`, score)
    }
  }

  const results = input.fixtures.map((fixture) =>
    determineFixtureResult(
      fixture,
      scoreMap.get(`${fixture.homeId}:${fixture.fplGameweek}`),
      scoreMap.get(`${fixture.awayId}:${fixture.fplGameweek}`),
      events.get(fixture.fplGameweek),
    ),
  )

  const groups = groupsFromPlayers(input.players)
  const standings = Object.fromEntries(
    (Object.keys(groups) as GroupId[]).map((group) => [
      group,
      standingsForGroup(groups[group], input.fixtures, results, input.players, input.qualifyPerGroup),
    ]),
  ) as Record<GroupId, StandingRow[]>

  const ties = input.knockoutTies.map((tie) =>
    resolveKnockoutTie(tie, input.fixtures, results, events, input.goalsByTie?.get(tie.id)),
  )

  return { events, results, standings, ties }
}

/** Ties level on aggregate whose winner still rests on the fallback tie-breaks, not goals. */
export function tiesNeedingGoals(resolved: ResolvedTournament, goalsByTie?: Map<string, KnockoutGoals[]>) {
  return resolved.ties.filter((tie) =>
    tie.winnerId != null
    && tie.decidedByTiebreak
    && tie.playerOneAggregate === tie.playerTwoAggregate
    && !goalsByTie?.has(tie.tieId),
  )
}
