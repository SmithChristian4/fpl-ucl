import { describe, expect, it } from 'vitest'
import champions from '../data/archive/champions.json'
import record from '../data/archive/2026-27-1/record.json'
import source from '../data/archive/2026-27-1/source.json'
import {
  drawKnockoutRound,
  drawnRoundProblems,
  KNOCKOUT_SLOTS,
  knockoutTieSlots,
  mergeKnockoutRound,
  nextRoundToDraw,
  stageIsDrawn,
} from '../lib/engine/knockout-draw'
import { previousMeetings, titlesForFplId } from '../lib/engine/history'
import { resolveTournament } from '../lib/engine/tournament'
import { buildArchiveRecord } from '../lib/engine/tournament-archive'
import type { ArchiveRecord, ArchiveSource } from '../lib/types/archive'

/** Tournament 1 as archived: a full, real tournament to test the engine against. */
const archived = source as unknown as ArchiveSource
const saved = record as unknown as ArchiveRecord

function copy(): ArchiveSource {
  return structuredClone(archived)
}

function resolve(input: ArchiveSource) {
  return resolveTournament({
    players: input.players,
    fixtures: input.fixtures,
    knockoutTies: input.knockoutTies,
    scores: input.scores,
    qualifyPerGroup: input.qualifyPerGroup,
  })
}

/** The source with its last gameweek marked confirmed or provisional. */
function withLastGameweek(provisional: boolean) {
  const input = copy()
  const last = String(Math.max(...Object.keys(input.scores).map(Number)))
  if (provisional) input.scores[last].provisional = true
  else delete input.scores[last].provisional
  return input
}

function withoutFinal(input: ArchiveSource) {
  input.knockoutTies = input.knockoutTies.filter((tie) => tie.stage !== 'final')
  input.fixtures = input.fixtures.filter((fixture) => fixture.stage !== 'final')
  return input
}

describe('archived tournament record', () => {
  it('rebuilds the saved record exactly from its source', () => {
    expect(buildArchiveRecord(archived)).toEqual(saved)
  })

  it('names the champions from the outcome and lists them in the generated honours file', () => {
    const winners = saved.managers.filter((manager) => manager.champion)
    expect(winners.map((manager) => manager.id).sort()).toEqual([...saved.outcome.championIds].sort())
    expect(winners.every((manager) => manager.reached === 'final')).toBe(true)
    expect(champions.filter((title) => title.slug === saved.slug).map((title) => title.fplId).sort())
      .toEqual(winners.map((manager) => manager.fplId).sort())
    expect(champions.every((title) => title.shared === (saved.outcome.type === 'shared'))).toBe(true)
  })

  it('records a shared title as an unplayed final between the two champions', () => {
    const final = saved.ties.find((tie) => tie.stage === 'final')
    expect(saved.outcome.type).toBe('shared')
    expect([final?.playerOneId, final?.playerTwoId].sort()).toEqual([...saved.outcome.championIds].sort())
    expect(final?.winnerId).toBeNull()
    expect(final?.playerOneAggregate).toBeNull()
  })

  it('places everyone by the furthest round they were drawn into', () => {
    const reached = (stage: string) => saved.managers.filter((manager) => manager.reached === stage).length
    expect(saved.managers).toHaveLength(32)
    expect(reached('group')).toBe(16)
    expect(reached('round-of-16')).toBe(8)
    expect(reached('quarter-final')).toBe(4)
    expect(reached('semi-final')).toBe(2)
    expect(reached('final')).toBe(2)
  })

  it('gives every award to a manager from the tournament', () => {
    const ids = new Set(saved.managers.map((manager) => manager.id))
    expect(saved.awards.map((award) => award.key)).toEqual([
      'golden-boot',
      'best-group-record',
      'highest-score',
      'biggest-win',
      'closest-tie',
    ])
    for (const award of saved.awards) {
      expect(award.managerIds.length).toBeGreaterThan(0)
      expect(award.managerIds.every((id) => ids.has(id))).toBe(true)
    }
  })

  it('flags gameweeks FPL had not confirmed', () => {
    expect(buildArchiveRecord(withLastGameweek(true)).provisionalGameweeks).toEqual([saved.lastGameweek])
    expect(buildArchiveRecord(withLastGameweek(false)).provisionalGameweeks).toEqual([])
  })
})

describe('resolveTournament', () => {
  it('works out group tables and knockout ties from frozen scores alone', () => {
    const resolved = resolve(archived)
    expect(Object.keys(resolved.standings).sort()).toEqual(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'])
    for (const rows of Object.values(resolved.standings)) {
      expect(rows).toHaveLength(4)
      expect(rows.every((row) => row.played === 6)).toBe(true)
    }
    expect(resolved.results).toHaveLength(archived.fixtures.length)
    expect(resolved.ties.filter((tie) => tie.winnerId != null)).toHaveLength(14)
  })

  it('treats a provisional gameweek as finished but unconfirmed', () => {
    const last = saved.lastGameweek
    expect(resolve(withLastGameweek(true)).events.get(last)).toMatchObject({ finished: true, dataChecked: false })
    expect(resolve(withLastGameweek(false)).events.get(last)).toMatchObject({ finished: true, dataChecked: true })
  })
})

describe('knockout draw', () => {
  it('lays out all fifteen tie slots before anything is drawn', () => {
    const slots = knockoutTieSlots([])
    expect(slots.map((tie) => tie.id)).toEqual([
      'R16-1', 'R16-2', 'R16-3', 'R16-4', 'R16-5', 'R16-6', 'R16-7', 'R16-8',
      'QF-1', 'QF-2', 'QF-3', 'QF-4',
      'SF-1', 'SF-2',
      'F-1',
    ])
    expect(slots.every((tie) => tie.playerOneId == null && tie.playerTwoId == null)).toBe(true)
    expect(slots.at(-1)?.secondLegFixtureId).toBeUndefined()
    expect(slots[0].secondLegFixtureId).toBe('R16-1-L2')
  })

  it('keeps drawn ties and fills the rest with empty slots', () => {
    const slots = knockoutTieSlots(archived.knockoutTies.filter((tie) => tie.stage === 'round-of-16'))
    expect(stageIsDrawn(slots, 'round-of-16')).toBe(true)
    expect(stageIsDrawn(slots, 'quarter-final')).toBe(false)
  })

  it('has nothing left to draw once the final is set', () => {
    const resolved = resolve(archived)
    expect(nextRoundToDraw(archived.knockoutTies, resolved, archived.matchdays, archived.fixtures)).toBeNull()
  })

  it('waits for the group stage before the Round of 16', () => {
    const input = copy()
    input.knockoutTies = []
    input.fixtures = input.fixtures.filter((fixture) => fixture.stage === 'group')
    input.scores = { 1: input.scores['1'] }
    const pending = nextRoundToDraw(input.knockoutTies, resolve(input), input.matchdays, input.fixtures)
    expect(pending).toMatchObject({ stage: 'round-of-16', ready: false, provisional: false })
    expect(pending?.waitingFor).toContain('group stage')
    expect(() => drawKnockoutRound('round-of-16', [], resolve(input), input.matchdays, () => 0)).toThrow()
  })

  it('draws the Round of 16 as group winners against runners-up from other groups', () => {
    const input = copy()
    input.knockoutTies = []
    input.fixtures = input.fixtures.filter((fixture) => fixture.stage === 'group')
    const resolved = resolve(input)
    const round = drawKnockoutRound('round-of-16', [], resolved, input.matchdays, () => 0.42)
    const groupOf = new Map(input.players.map((player) => [player.id, player.group]))
    const position = new Map(Object.values(resolved.standings).flat().map((row) => [row.playerId, row.position]))

    expect(round.ties).toHaveLength(8)
    expect(round.fixtures).toHaveLength(16)
    expect(new Set(round.ties.flatMap((tie) => [tie.playerOneId, tie.playerTwoId])).size).toBe(16)
    for (const tie of round.ties) {
      expect(position.get(tie.playerOneId!)).toBe(1)
      expect(position.get(tie.playerTwoId!)).toBe(2)
      expect(groupOf.get(tie.playerOneId!)).not.toBe(groupOf.get(tie.playerTwoId!))
      // The runner-up hosts the first leg, the group winner the second.
      const first = round.fixtures.find((fixture) => fixture.id === tie.firstLegFixtureId)
      const second = round.fixtures.find((fixture) => fixture.id === tie.secondLegFixtureId)
      expect(first).toMatchObject({ homeId: tie.playerTwoId, awayId: tie.playerOneId, leg: 1 })
      expect(second).toMatchObject({ homeId: tie.playerOneId, awayId: tie.playerTwoId, leg: 2 })
    }
  })

  it('makes the final from the two semi-final winners, as a single leg', () => {
    const input = withoutFinal(withLastGameweek(false))
    const resolved = resolve(input)
    const pending = nextRoundToDraw(input.knockoutTies, resolved, input.matchdays, input.fixtures)
    expect(pending).toMatchObject({ stage: 'final', ready: true, provisional: false, waitingFor: null })

    const winners = ['SF-1', 'SF-2'].map((id) => resolved.ties.find((tie) => tie.tieId === id)?.winnerId)
    expect(winners.every((id) => id != null)).toBe(true)
    const round = drawKnockoutRound('final', input.knockoutTies, resolved, input.matchdays, () => 0)
    expect(round.ties).toEqual([{
      id: 'F-1',
      stage: 'final',
      playerOneId: winners[0],
      playerTwoId: winners[1],
      firstLegFixtureId: 'F-1-L1',
    }])
    expect(round.fixtures).toHaveLength(1)
    expect(round.fixtures[0]).toMatchObject({ id: 'F-1-L1', homeId: winners[0], awayId: winners[1] })
    expect(round.fixtures[0].leg).toBeUndefined()
  })

  it('says when a round would be drawn from scores FPL has not confirmed', () => {
    const input = withoutFinal(withLastGameweek(true))
    const pending = nextRoundToDraw(input.knockoutTies, resolve(input), input.matchdays, input.fixtures)
    expect(pending).toMatchObject({ stage: 'final', ready: true, provisional: true })
  })

  it('merges a new round into the file without touching earlier rounds', () => {
    const input = withoutFinal(copy())
    const before = {
      fixtures: input.fixtures.filter((fixture) => fixture.stage !== 'group'),
      ties: knockoutTieSlots(input.knockoutTies),
    }
    const round = drawKnockoutRound('final', input.knockoutTies, resolve(input), input.matchdays, () => 0)
    const merged = mergeKnockoutRound(before, 'final', round)

    expect(merged.ties).toHaveLength(15)
    expect(merged.ties.map((tie) => tie.id)).toEqual(knockoutTieSlots([]).map((tie) => tie.id))
    expect(merged.ties.slice(0, 14)).toEqual(input.knockoutTies)
    expect(merged.fixtures).toHaveLength(before.fixtures.length + 1)
    expect(merged.fixtures.at(-1)?.id).toBe('F-1-L1')
    // Drawing the same round again replaces it rather than adding to it.
    expect(mergeKnockoutRound(merged, 'final', round)).toEqual(merged)
  })

  it('accepts a bracket that matches the results', () => {
    expect(drawnRoundProblems(archived.knockoutTies, resolve(archived))).toEqual([])
  })

  it('reports a round whose line-up no longer matches once confirmed scores flip a tie', () => {
    const input = copy()
    const semi = resolve(input).ties.find((tie) => tie.tieId === 'SF-1')!
    const loserId = semi.winnerId === semi.playerOneId ? semi.playerTwoId : semi.playerOneId
    const secondLeg = input.fixtures.find((fixture) => fixture.id === 'SF-1-L2')!
    const score = input.scores[String(secondLeg.fplGameweek)].scores.find((entry) => entry.managerId === loserId)!
    score.points += 500
    score.netPoints += 500

    const problems = drawnRoundProblems(input.knockoutTies, resolve(input))
    expect(problems).toHaveLength(1)
    expect(problems[0]).toContain(KNOCKOUT_SLOTS.final.label)
    expect(problems[0]).toContain(String(loserId))
  })
})

describe('honours and previous meetings', () => {
  it('finds past titles by FPL ID, so they follow a manager into a new tournament', () => {
    const [first] = champions
    expect(titlesForFplId(champions, first.fplId)).toEqual([first])
    expect(titlesForFplId(champions, 1)).toEqual([])
    expect(titlesForFplId(champions, 0)).toEqual([])
    expect(titlesForFplId(champions, undefined)).toEqual([])
  })

  it('lists every archived fixture between two managers from the first one\'s point of view', () => {
    const fixture = saved.fixtures.find((entry) => entry.id === 'SF-1-L1')!
    const home = saved.managers.find((manager) => manager.id === fixture.homeId)!
    const away = saved.managers.find((manager) => manager.id === fixture.awayId)!

    const meetings = previousMeetings([saved], home.fplId, away.fplId)
    expect(meetings.map((meeting) => meeting.fixtureId)).toEqual(['SF-1-L1', 'SF-1-L2'])
    expect(meetings[0]).toMatchObject({
      slug: saved.slug,
      stage: 'semi-final',
      leg: 1,
      leftScore: fixture.homeScore,
      rightScore: fixture.awayScore,
    })

    const reversed = previousMeetings([saved], away.fplId, home.fplId)
    expect(reversed[0]).toMatchObject({ leftScore: fixture.awayScore, rightScore: fixture.homeScore })
    expect(reversed.map((meeting) => meeting.outcome)).toEqual(
      meetings.map((meeting) => meeting.outcome === 'left' ? 'right' : meeting.outcome === 'right' ? 'left' : 'draw'),
    )
  })

  it('leaves out the unplayed final and managers with no history', () => {
    const [one, two] = saved.outcome.championIds.map((id) => saved.managers.find((manager) => manager.id === id)!)
    expect(previousMeetings([saved], one.fplId, two.fplId).some((meeting) => meeting.stage === 'final')).toBe(false)
    expect(previousMeetings([saved], one.fplId, 999999999)).toEqual([])
    expect(previousMeetings([saved], one.fplId, one.fplId)).toEqual([])
    expect(previousMeetings([saved], 0, two.fplId)).toEqual([])
  })
})
