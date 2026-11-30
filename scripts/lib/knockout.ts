import { goalsFromCountingPicks, type KnockoutGoals } from '../../lib/engine/knockout'
import {
  drawKnockoutRound,
  drawnRoundProblems,
  knockoutTieSlots,
  mergeKnockoutRound,
  nextRoundToDraw,
  type KnockoutFile,
} from '../../lib/engine/knockout-draw'
import { resolveTournament, tiesNeedingGoals, type TournamentInput } from '../../lib/engine/tournament'
import type {
  CompetitionPlayer,
  FrozenScoresFile,
  MatchdayMap,
  TournamentFixture,
} from '../../lib/types/competition'
import type { LivePlayerStats } from '../../lib/types/squad'
import { FILES, readJson, writeJson } from './files'
import { loadLiveStats, loadPicks, secureRandom } from './fpl'

/**
 * Resolves the tournament from frozen scores, fetching goals from FPL for any tie that is
 * level on aggregate so its winner matches the one the website shows.
 */
export async function resolveWithGoals(input: TournamentInput) {
  const first = resolveTournament(input)
  const level = tiesNeedingGoals(first)
  if (!level.length) return first

  const liveByGameweek = new Map<number, Map<number, LivePlayerStats>>()
  const goalsByTie = new Map<string, KnockoutGoals[]>()

  for (const tie of level) {
    const config = input.knockoutTies.find((entry) => entry.id === tie.tieId)
    const gameweeks = [config?.firstLegFixtureId, config?.secondLegFixtureId]
      .map((id) => input.fixtures.find((fixture) => fixture.id === id)?.fplGameweek)
      .filter((gameweek): gameweek is number => gameweek != null)

    const goals: KnockoutGoals[] = []
    for (const playerId of [tie.playerOneId, tie.playerTwoId]) {
      const player = input.players.find((entry) => entry.id === playerId)
      if (!player?.fplId) continue
      const total: KnockoutGoals = { playerId: player.id, goalsScored: 0, goalsConceded: 0 }
      for (const gameweek of gameweeks) {
        if (!liveByGameweek.has(gameweek)) liveByGameweek.set(gameweek, await loadLiveStats(gameweek))
        const picks = await loadPicks(player.fplId, gameweek)
        const leg = goalsFromCountingPicks(picks.picks ?? [], liveByGameweek.get(gameweek)!)
        total.goalsScored += leg.goalsScored
        total.goalsConceded += leg.goalsConceded
      }
      goals.push(total)
    }
    if (goals.length === 2) goalsByTie.set(tie.tieId, goals)
  }

  return resolveTournament({ ...input, goalsByTie })
}

export interface DrawInput {
  players: CompetitionPlayer[]
  groupFixtures: TournamentFixture[]
  matchdays: MatchdayMap[]
  qualifyPerGroup: number
  scores: FrozenScoresFile
}

export interface DrawOptions {
  /** Allow a draw based on scores FPL has not data-checked yet. */
  provisional: boolean
  dryRun?: boolean
  log: (line: string) => void
}

/**
 * Draws the next knockout round into data/knockout.json if the round before it is complete.
 * Returns true when a round was drawn.
 */
export async function drawNextRound(input: DrawInput, options: DrawOptions) {
  const file = readJson<KnockoutFile>(FILES.knockout, { fixtures: [], ties: [] })
  const ties = knockoutTieSlots(file.ties)
  const fixtures = [...input.groupFixtures, ...file.fixtures]
  const nameOf = (id: number | null) => input.players.find((player) => player.id === id)?.name ?? 'TBD'

  const resolved = await resolveWithGoals({
    players: input.players,
    fixtures,
    knockoutTies: ties,
    scores: input.scores,
    qualifyPerGroup: input.qualifyPerGroup,
  })

  const problems = drawnRoundProblems(ties, resolved)
  if (problems.length) {
    options.log('Knockout: STOP. A round already drawn no longer matches the results before it:')
    for (const problem of problems) options.log(`  ${problem}`)
    options.log('  Nothing was changed. Decide with the league whether that round is redrawn, then edit data/knockout.json.')
    process.exitCode = 1
    return false
  }

  const next = nextRoundToDraw(ties, resolved, input.matchdays, fixtures)
  if (!next) {
    options.log('Knockout: every round is already drawn')
    return false
  }
  if (!next.ready) {
    options.log(`Knockout: ${next.label} not drawn yet, waiting for ${next.waitingFor}`)
    return false
  }
  if (next.provisional && !options.provisional) {
    options.log(`Knockout: ${next.label} could be drawn, but only from provisional scores. Wait for FPL to confirm them, or add --provisional.`)
    return false
  }

  const round = drawKnockoutRound(next.stage, ties, resolved, input.matchdays, secureRandom)
  options.log(`Knockout: ${next.label} drawn${next.provisional ? ' from provisional scores' : ''}${options.dryRun ? ' (dry run, nothing written)' : ''}`)
  for (const tie of round.ties) {
    options.log(`  ${tie.id}: ${nameOf(tie.playerOneId)} v ${nameOf(tie.playerTwoId)}`)
  }
  if (!options.dryRun) writeJson(FILES.knockout, mergeKnockoutRound(file, next.stage, round))
  return true
}
