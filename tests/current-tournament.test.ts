import { describe, expect, it } from 'vitest'
import { competition, fixtures, groupIds, groups, knockoutTies, matchday1Fixtures, matchdays, players } from '../data'
import champions from '../data/archive/champions.json'
import draw from '../data/draw.json'
import { committedFrozenGameweeks, frozenArchiveForGameweek, frozenScoresFile } from '../data/frozen-scores'
import { titleHolders, titlesFor } from '../data/honours'
import { roster } from '../data/roster'

/** Checks on the committed data files for the tournament currently being played. */
describe('current tournament data', () => {
  it('has 32 managers, each with a unique id and a unique FPL ID', () => {
    expect(roster).toHaveLength(32)
    expect(new Set(roster.map((entry) => entry.id)).size).toBe(32)
    expect(new Set(roster.map((entry) => entry.fplId)).size).toBe(32)
    expect(roster.every((entry) => entry.fplId > 0 && entry.name.trim().length > 0)).toBe(true)
  })

  it('has a saved draw that contains every manager exactly once', () => {
    expect(draw.drawnAt).toBeTruthy()
    expect([...draw.order].sort((a, b) => a - b)).toEqual(roster.map((entry) => entry.id).sort((a, b) => a - b))
  })

  it('deals the draw across the groups in turn: the nth name goes to group n mod 8', () => {
    for (const [position, id] of draw.order.entries()) {
      expect(players.find((player) => player.id === id)?.group).toBe(groupIds[position % groupIds.length])
    }
    for (const group of groupIds) {
      expect(groups[group]).toHaveLength(4)
    }
  })

  it('opens with the drawn Matchday 1 pairings', () => {
    expect(matchday1Fixtures).toHaveLength(16)
    for (const group of groupIds) {
      const drawn = (draw.matchday1 as Record<string, number[][]>)[group]
      expect(drawn.flat().sort()).toEqual([...groups[group]].sort())
      expect(matchday1Fixtures.filter((fixture) => fixture.group === group).map((fixture) => [fixture.homeId, fixture.awayId]))
        .toEqual(drawn)
    }
    const opening = fixtures.filter((fixture) => fixture.matchday === 1)
    expect(opening.map((fixture) => [fixture.homeId, fixture.awayId]))
      .toEqual(matchday1Fixtures.map((fixture) => [fixture.homeId, fixture.awayId]))
  })

  it('has every manager play each group rival home and away, once per matchday', () => {
    const groupFixtures = fixtures.filter((fixture) => fixture.stage === 'group')
    expect(groupFixtures).toHaveLength(96)
    for (const player of players) {
      const own = groupFixtures.filter((fixture) => fixture.homeId === player.id || fixture.awayId === player.id)
      const rivals = groups[player.group].filter((id) => id !== player.id).sort()
      expect(own.map((fixture) => fixture.matchday).sort()).toEqual([1, 2, 3, 4, 5, 6])
      expect(own.filter((fixture) => fixture.homeId === player.id).map((fixture) => fixture.awayId).sort()).toEqual(rivals)
      expect(own.filter((fixture) => fixture.awayId === player.id).map((fixture) => fixture.homeId).sort()).toEqual(rivals)
    }
  })

  it('maps the thirteen matchdays onto consecutive gameweeks inside the season', () => {
    expect(matchdays).toHaveLength(13)
    const gameweeks = matchdays.map((entry) => entry.fplGameweek)
    expect(gameweeks).toEqual(gameweeks.map((_, index) => gameweeks[0] + index))
    expect(gameweeks.at(-1)).toBeLessThanOrEqual(38)
    for (const fixture of fixtures) {
      expect(matchdays.find((entry) => entry.matchday === fixture.matchday)?.fplGameweek).toBe(fixture.fplGameweek)
    }
  })

  it('only holds knockout ties and frozen scores for its own managers and gameweeks', () => {
    const ids = new Set(players.map((player) => player.id))
    const gameweeks = new Set(matchdays.map((entry) => entry.fplGameweek))
    expect(knockoutTies).toHaveLength(15)
    for (const tie of knockoutTies) {
      for (const id of [tie.playerOneId, tie.playerTwoId]) {
        if (id != null) expect(ids.has(id)).toBe(true)
      }
    }
    for (const [gameweek, archive] of Object.entries(frozenScoresFile)) {
      expect(gameweeks.has(Number(gameweek))).toBe(true)
      expect(archive.scores.every((score) => ids.has(score.managerId))).toBe(true)
    }
  })

  it('never serves a provisional freeze to the website', () => {
    for (const gameweek of Object.keys(frozenScoresFile).map(Number)) {
      const archive = frozenScoresFile[String(gameweek)]
      expect(frozenArchiveForGameweek(gameweek)).toBe(archive.provisional ? null : archive)
      expect(committedFrozenGameweeks().includes(gameweek)).toBe(!archive.provisional && archive.scores.length > 0)
    }
    expect(frozenArchiveForGameweek(999)).toBeNull()
  })

  it('numbers the tournament one after the archived ones and stars the holders still playing', () => {
    expect(competition.edition).toBe(new Set(champions.map((title) => title.slug)).size + 1)
    const holders = titleHolders()
    expect(holders.length).toBeGreaterThan(0)
    for (const holder of holders) {
      const player = players.find((entry) => entry.fplId === holder.fplId)
      if (player) expect(titlesFor(player.id).map((title) => title.slug)).toContain(holder.slug)
    }
    const fresh = players.find((player) => !champions.some((title) => title.fplId === player.fplId))!
    expect(titlesFor(fresh.id)).toEqual([])
  })
})
