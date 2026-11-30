import type { KnockoutTieConfig, MatchdayMap, Stage, TournamentFixture } from '../types/competition'
import { drawOpen, drawRoundOf16 } from './draw'
import { qualifiedSides } from './qualification'
import type { ResolvedTournament } from './tournament'

export type KnockoutStage = Exclude<Stage, 'group'>

export const KNOCKOUT_STAGES: KnockoutStage[] = ['round-of-16', 'quarter-final', 'semi-final', 'final']

export const KNOCKOUT_SLOTS: Record<KnockoutStage, { prefix: string, ties: number, legs: 1 | 2, label: string }> = {
  'round-of-16': { prefix: 'R16', ties: 8, legs: 2, label: 'Round of 16' },
  'quarter-final': { prefix: 'QF', ties: 4, legs: 2, label: 'Quarter-finals' },
  'semi-final': { prefix: 'SF', ties: 2, legs: 2, label: 'Semi-finals' },
  'final': { prefix: 'F', ties: 1, legs: 1, label: 'Final' },
}

export interface KnockoutFile {
  fixtures: TournamentFixture[]
  ties: KnockoutTieConfig[]
}

/** Every tie slot in bracket order, with undrawn slots left empty. */
export function knockoutTieSlots(drawn: KnockoutTieConfig[]): KnockoutTieConfig[] {
  const byId = new Map(drawn.map((tie) => [tie.id, tie]))
  return KNOCKOUT_STAGES.flatMap((stage) => {
    const slot = KNOCKOUT_SLOTS[stage]
    return Array.from({ length: slot.ties }, (_, index) => {
      const id = `${slot.prefix}-${index + 1}`
      const existing = byId.get(id)
      if (existing) return existing
      const empty: KnockoutTieConfig = {
        id,
        stage,
        playerOneId: null,
        playerTwoId: null,
        firstLegFixtureId: `${id}-L1`,
      }
      if (slot.legs === 2) empty.secondLegFixtureId = `${id}-L2`
      return empty
    })
  })
}

function drawnTies(ties: KnockoutTieConfig[], stage: KnockoutStage) {
  return ties.filter((tie) => tie.stage === stage && tie.playerOneId != null && tie.playerTwoId != null)
}

export function stageIsDrawn(ties: KnockoutTieConfig[], stage: KnockoutStage) {
  return drawnTies(ties, stage).length === KNOCKOUT_SLOTS[stage].ties
}

function gameweekRange(matchdays: MatchdayMap[], stage: Stage) {
  const gameweeks = matchdays.filter((entry) => entry.stage === stage).map((entry) => entry.fplGameweek)
  if (!gameweeks.length) return ''
  const first = Math.min(...gameweeks)
  const last = Math.max(...gameweeks)
  return first === last ? `GW${first}` : `GW${first}–${last}`
}

function previousStage(stage: KnockoutStage): Stage {
  const index = KNOCKOUT_STAGES.indexOf(stage)
  return index === 0 ? 'group' : KNOCKOUT_STAGES[index - 1]
}

function stageWinners(stage: KnockoutStage, ties: KnockoutTieConfig[], resolved: ResolvedTournament) {
  const resultById = new Map(resolved.ties.map((tie) => [tie.tieId, tie]))
  return drawnTies(ties, stage).map((tie) => resultById.get(tie.id))
}

/** Who the given round should contain, or null while the round before it is unfinished. */
function expectedParticipants(stage: KnockoutStage, ties: KnockoutTieConfig[], resolved: ResolvedTournament) {
  const before = previousStage(stage)
  if (before === 'group') {
    const sides = qualifiedSides(resolved.standings)
    if (sides.length !== KNOCKOUT_SLOTS['round-of-16'].ties) return null
    return sides.flatMap((side) => [side.winnerId, side.runnerUpId])
  }
  if (!stageIsDrawn(ties, before)) return null
  const winners = stageWinners(before, ties, resolved).map((tie) => tie?.winnerId ?? null)
  if (winners.some((id) => id == null)) return null
  return winners as number[]
}

export interface PendingRound {
  stage: KnockoutStage
  label: string
  ready: boolean
  /** True when the round before it rests on scores FPL has not confirmed yet. */
  provisional: boolean
  /** What has to finish first, when not ready. */
  waitingFor: string | null
}

/** The next round without a draw, and whether the round before it has finished. */
export function nextRoundToDraw(
  ties: KnockoutTieConfig[],
  resolved: ResolvedTournament,
  matchdays: MatchdayMap[],
  fixtures: TournamentFixture[],
): PendingRound | null {
  const stage = KNOCKOUT_STAGES.find((entry) => !stageIsDrawn(ties, entry))
  if (!stage) return null

  const before = previousStage(stage)
  const beforeLabel = before === 'group' ? 'group stage' : KNOCKOUT_SLOTS[before].label.toLowerCase()
  const ready = expectedParticipants(stage, ties, resolved) != null
  const resultById = new Map(resolved.results.map((result) => [result.fixtureId, result]))
  const provisional = ready && fixtures
    .filter((fixture) => fixture.stage === before)
    .some((fixture) => resultById.get(fixture.id)?.status !== 'final')

  return {
    stage,
    label: KNOCKOUT_SLOTS[stage].label,
    ready,
    provisional,
    waitingFor: ready ? null : `the ${beforeLabel} (${gameweekRange(matchdays, before)})`,
  }
}

function fixtureFor(
  id: string,
  stage: KnockoutStage,
  homeId: number,
  awayId: number,
  leg: 1 | 2,
  matchdays: MatchdayMap[],
): TournamentFixture {
  const twoLegged = KNOCKOUT_SLOTS[stage].legs === 2
  const map = matchdays.find((entry) => entry.stage === stage && (entry.leg ?? 1) === leg)
  if (!map) throw new Error(`No matchday mapping for ${stage} leg ${leg}`)
  const fixture: TournamentFixture = {
    id,
    stage,
    matchday: map.matchday,
    fplGameweek: map.fplGameweek,
    homeId,
    awayId,
  }
  if (twoLegged) fixture.leg = leg
  return fixture
}

/**
 * Draws one knockout round. The Round of 16 pairs group winners with runners-up from other
 * groups; quarter- and semi-finals are open draws; the final is simply the two semi-final winners.
 * `random` is injected so the website never randomises anything at request time.
 */
export function drawKnockoutRound(
  stage: KnockoutStage,
  ties: KnockoutTieConfig[],
  resolved: ResolvedTournament,
  matchdays: MatchdayMap[],
  random: () => number,
): KnockoutFile {
  const participants = expectedParticipants(stage, ties, resolved)
  if (!participants) throw new Error(`The ${KNOCKOUT_SLOTS[stage].label} cannot be drawn yet`)

  const slot = KNOCKOUT_SLOTS[stage]
  let pairs: Array<[number, number]>
  if (stage === 'round-of-16') {
    // Tie lists the group winner first; the runner-up hosts the first leg.
    pairs = drawRoundOf16(qualifiedSides(resolved.standings), random).map((tie) => [tie.winnerId, tie.runnerUpId])
  }
  else if (stage === 'final') {
    pairs = [[participants[0], participants[1]]]
  }
  else {
    pairs = drawOpen(participants, random)
  }

  const fixtures: TournamentFixture[] = []
  const drawn = pairs.map(([one, two], index) => {
    const id = `${slot.prefix}-${index + 1}`
    const firstHome = stage === 'round-of-16' ? two : one
    const firstAway = stage === 'round-of-16' ? one : two
    const first = fixtureFor(`${id}-L1`, stage, firstHome, firstAway, 1, matchdays)
    fixtures.push(first)
    const tie: KnockoutTieConfig = {
      id,
      stage,
      playerOneId: one,
      playerTwoId: two,
      firstLegFixtureId: first.id,
    }
    if (slot.legs === 2) {
      const second = fixtureFor(`${id}-L2`, stage, firstAway, firstHome, 2, matchdays)
      fixtures.push(second)
      tie.secondLegFixtureId = second.id
    }
    return tie
  })

  return { fixtures, ties: drawn }
}

/** Replaces one round in the knockout file, leaving the other rounds untouched. */
export function mergeKnockoutRound(file: KnockoutFile, stage: KnockoutStage, round: KnockoutFile): KnockoutFile {
  const order = (id: string) => {
    const [prefix, number] = id.split('-')
    const stageIndex = KNOCKOUT_STAGES.findIndex((entry) => KNOCKOUT_SLOTS[entry].prefix === prefix)
    return stageIndex * 1000 + Number(number)
  }
  const byBracket = <T extends { id: string }>(items: T[]) =>
    [...items].sort((left, right) => order(left.id) - order(right.id) || left.id.localeCompare(right.id))

  return {
    fixtures: byBracket([...file.fixtures.filter((fixture) => fixture.stage !== stage), ...round.fixtures]),
    ties: byBracket([
      ...file.ties.filter((tie) => tie.stage !== stage && tie.playerOneId != null && tie.playerTwoId != null),
      ...round.ties,
    ]),
  }
}

/**
 * Rounds already drawn whose line-up no longer matches the results before them. That can only
 * happen when a round was drawn from provisional scores and FPL's confirmed scores changed an outcome.
 */
export function drawnRoundProblems(ties: KnockoutTieConfig[], resolved: ResolvedTournament) {
  const problems: string[] = []
  for (const stage of KNOCKOUT_STAGES) {
    if (!stageIsDrawn(ties, stage)) continue
    const expected = expectedParticipants(stage, ties, resolved)
    if (!expected) continue
    const actual = new Set(drawnTies(ties, stage).flatMap((tie) => [tie.playerOneId, tie.playerTwoId]))
    const missing = expected.filter((id) => !actual.has(id))
    const extra = [...actual].filter((id): id is number => id != null && !expected.includes(id))
    if (missing.length || extra.length) {
      problems.push(
        `${KNOCKOUT_SLOTS[stage].label}: drawn with manager id(s) ${extra.join(', ') || 'none'} `
        + `but the results now put manager id(s) ${missing.join(', ') || 'none'} through instead`,
      )
    }
  }
  return problems
}
