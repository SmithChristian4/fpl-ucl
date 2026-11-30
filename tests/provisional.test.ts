import { describe, expect, it } from 'vitest'
import { projectedCompetitionPoints } from '../lib/engine/provisional'
import type { LeaguePick } from '../lib/types/league'
import type { CataloguePlayer, LivePlayerStats } from '../lib/types/squad'

// Elements 1 and 12 are keepers, 2-4 and 13 defenders, 5-8, 14 and 15 midfielders, 9-11 forwards.
const elementTypes = [1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 1, 2, 3, 3]
const catalogue = new Map<number, CataloguePlayer>(elementTypes.map((elementType, index) => [
  index + 1,
  { id: index + 1, webName: `P${index + 1}`, teamId: 1, teamCode: 1, elementType, code: index + 1 },
]))
const finished = new Map([[1, true]])

function squad(captainMultiplier = 2): LeaguePick[] {
  return Array.from({ length: 15 }, (_, index) => {
    const position = index + 1
    return {
      element: position,
      position,
      multiplier: position === 9 ? captainMultiplier : position <= 11 ? 1 : 0,
      isCaptain: position === 9,
      isViceCaptain: position === 10,
    }
  })
}

/** Everyone played 90 minutes for 2 points unless overridden. */
function live(overrides: Record<number, Partial<LivePlayerStats>> = {}) {
  return new Map<number, LivePlayerStats>(elementTypes.map((_, index) => [
    index + 1,
    { minutes: 90, points: 2, ...overrides[index + 1] },
  ]))
}

describe('projectedCompetitionPoints', () => {
  it('adds up the starting XI with the captain doubled', () => {
    expect(projectedCompetitionPoints(squad(), null, live(), finished, catalogue)).toBe(24)
  })

  it('brings on the first bench player for a starter who did not play', () => {
    const stats = live({ 11: { minutes: 0, points: 0 }, 13: { points: 6 } })
    expect(projectedCompetitionPoints(squad(), null, stats, finished, catalogue)).toBe(28)
  })

  it('passes the armband to the vice-captain when the captain did not play', () => {
    const stats = live({ 9: { minutes: 0, points: 0 }, 10: { points: 5 }, 13: { points: 1 } })
    // Captain out: 9 starters on 2, the vice-captain's 5 doubled, and the first sub's 1.
    expect(projectedCompetitionPoints(squad(), null, stats, finished, catalogue)).toBe(29)
  })

  it('counts a Triple Captain as a normal captain', () => {
    const stats = live({ 9: { points: 10 } })
    expect(projectedCompetitionPoints(squad(3), '3xc', stats, finished, catalogue)).toBe(40)
  })

  it('counts only the starting XI on a Bench Boost', () => {
    const boosted = squad().map((pick) => ({ ...pick, multiplier: pick.position === 9 ? 2 : 1 }))
    const stats = live({ 12: { points: 9 }, 13: { points: 9 }, 14: { points: 9 }, 15: { points: 9 } })
    expect(projectedCompetitionPoints(boosted, 'bboost', stats, finished, catalogue)).toBe(24)
  })
})
