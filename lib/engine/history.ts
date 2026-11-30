import type { ArchiveRecord } from '../types/archive'
import type { Stage } from '../types/competition'

export interface ChampionTitle {
  slug: string
  title: string
  shared: boolean
  fplId: number
  name: string
}

/** Past titles for one manager. Managers are matched across tournaments by FPL ID. */
export function titlesForFplId(titles: ChampionTitle[], fplId: number | undefined) {
  if (!fplId) return []
  return titles.filter((title) => title.fplId === fplId)
}

export interface PreviousMeeting {
  slug: string
  tournament: string
  fixtureId: string
  stage: Stage
  leg?: 1 | 2
  gameweek: number
  /** Scores from the point of view of the two managers asked about, in that order. */
  leftScore: number
  rightScore: number
  outcome: 'left' | 'right' | 'draw'
}

/** Every fixture two managers played against each other in archived tournaments, oldest first. */
export function previousMeetings(
  archives: ArchiveRecord[],
  leftFplId: number | undefined,
  rightFplId: number | undefined,
): PreviousMeeting[] {
  if (!leftFplId || !rightFplId || leftFplId === rightFplId) return []
  const meetings: PreviousMeeting[] = []

  for (const record of archives) {
    const left = record.managers.find((manager) => manager.fplId === leftFplId)
    const right = record.managers.find((manager) => manager.fplId === rightFplId)
    if (!left || !right) continue

    for (const fixture of record.fixtures) {
      if (fixture.homeScore == null || fixture.awayScore == null) continue
      const leftHome = fixture.homeId === left.id && fixture.awayId === right.id
      const leftAway = fixture.awayId === left.id && fixture.homeId === right.id
      if (!leftHome && !leftAway) continue
      const leftScore = leftHome ? fixture.homeScore : fixture.awayScore
      const rightScore = leftHome ? fixture.awayScore : fixture.homeScore
      meetings.push({
        slug: record.slug,
        tournament: record.title,
        fixtureId: fixture.id,
        stage: fixture.stage,
        leg: fixture.leg,
        gameweek: fixture.fplGameweek,
        leftScore,
        rightScore,
        outcome: leftScore > rightScore ? 'left' : rightScore > leftScore ? 'right' : 'draw',
      })
    }
  }

  return meetings.sort((first, second) => first.gameweek - second.gameweek)
}
