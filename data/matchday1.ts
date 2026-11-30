import type { GroupId, TournamentFixture } from '../lib/types/competition'
import { groupIds } from './competition'
import draw from './draw.json'
import { groupMatchdays } from './matchdays'

/**
 * Matchday 1 as drawn (data/draw.json). Do not regenerate: the rest of the group
 * schedule in data/fixtures.ts is built around these pairings.
 */
const pairings = draw.matchday1 as Record<GroupId, Array<[number, number]>>
const first = groupMatchdays[0]

export const matchday1Fixtures: TournamentFixture[] = groupIds.flatMap((group) =>
  (pairings[group] ?? []).map(([homeId, awayId], index) => ({
    id: `${group}-MD1-${index + 1}`,
    stage: 'group' as const,
    group,
    matchday: first.matchday,
    fplGameweek: first.fplGameweek,
    homeId,
    awayId,
  })),
)
