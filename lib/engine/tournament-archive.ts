import type {
  ArchiveAward,
  ArchiveFixture,
  ArchiveManager,
  ArchiveRecord,
  ArchiveSource,
  ArchiveTie,
} from '../types/archive'
import type { GroupId, StandingRow } from '../types/competition'
import { KNOCKOUT_STAGES, stageIsDrawn } from './knockout-draw'
import { STAGE_LABEL, STAGE_ORDER } from './stages'
import { resolveTournament } from './tournament'

function signed(value: number) {
  return value > 0 ? `+${value}` : String(value)
}

function buildAwards(
  source: ArchiveSource,
  fixtures: ArchiveFixture[],
  standings: Record<GroupId, StandingRow[]>,
  ties: ArchiveTie[],
): ArchiveAward[] {
  const nameOf = (id: number) => source.players.find((player) => player.id === id)?.name ?? `Manager ${id}`
  const awards: ArchiveAward[] = []
  const rows = Object.values(standings).flat().filter((row) => row.played > 0)
  const played = fixtures.filter((fixture) => fixture.homeScore != null && fixture.awayScore != null)

  if (rows.length) {
    const topPoints = Math.max(...rows.map((row) => row.pointsFor))
    const scorers = rows.filter((row) => row.pointsFor === topPoints)
    awards.push({
      key: 'golden-boot',
      title: 'Golden Boot',
      description: 'Most FPL points in the group stage',
      managerIds: scorers.map((row) => row.playerId),
      value: `${topPoints} pts`,
      detail: `Across ${scorers[0].played} group matches`,
    })

    const best = [...rows].sort((left, right) =>
      right.points - left.points || right.difference - left.difference || right.pointsFor - left.pointsFor,
    )[0]
    const equals = rows.filter((row) =>
      row.points === best.points && row.difference === best.difference && row.pointsFor === best.pointsFor,
    )
    awards.push({
      key: 'best-group-record',
      title: 'Best group record',
      description: 'Most competition points in the group stage',
      managerIds: equals.map((row) => row.playerId),
      value: `${best.points} pts`,
      detail: `Won ${best.won}, drew ${best.drawn}, lost ${best.lost} · ${signed(best.difference)}`,
    })
  }

  if (played.length) {
    const sides = played.flatMap((fixture) => [
      { fixture, managerId: fixture.homeId, opponentId: fixture.awayId, score: fixture.homeScore as number },
      { fixture, managerId: fixture.awayId, opponentId: fixture.homeId, score: fixture.awayScore as number },
    ])
    const topScore = Math.max(...sides.map((side) => side.score))
    const top = sides.filter((side) => side.score === topScore)
    awards.push({
      key: 'highest-score',
      title: 'Highest score',
      description: 'Best single gameweek in a fixture',
      managerIds: [...new Set(top.map((side) => side.managerId))],
      value: `${topScore} pts`,
      detail: top.length === 1
        ? `v ${nameOf(top[0].opponentId)} · ${STAGE_LABEL[top[0].fixture.stage]}, GW${top[0].fixture.fplGameweek}`
        : `Reached ${top.length} times`,
    })

    const decided = played.filter((fixture) => fixture.winnerId != null)
    if (decided.length) {
      const margin = (fixture: ArchiveFixture) => Math.abs((fixture.homeScore as number) - (fixture.awayScore as number))
      const widest = Math.max(...decided.map(margin))
      const routs = decided.filter((fixture) => margin(fixture) === widest)
      const rout = routs[0]
      const loserId = rout.winnerId === rout.homeId ? rout.awayId : rout.homeId
      const high = Math.max(rout.homeScore as number, rout.awayScore as number)
      const low = Math.min(rout.homeScore as number, rout.awayScore as number)
      awards.push({
        key: 'biggest-win',
        title: 'Biggest win',
        description: 'Widest margin in a single fixture',
        managerIds: [...new Set(routs.map((fixture) => fixture.winnerId as number))],
        value: `${high}–${low}`,
        detail: routs.length === 1
          ? `By ${widest} v ${nameOf(loserId)} · ${STAGE_LABEL[rout.stage]}, GW${rout.fplGameweek}`
          : `A ${widest}-point margin, ${routs.length} times`,
      })
    }
  }

  const settled = ties.filter((tie) =>
    tie.winnerId != null && tie.playerOneAggregate != null && tie.playerTwoAggregate != null,
  )
  if (settled.length) {
    const gap = (tie: ArchiveTie) => Math.abs((tie.playerOneAggregate as number) - (tie.playerTwoAggregate as number))
    const narrowest = Math.min(...settled.map(gap))
    const close = settled.filter((tie) => gap(tie) === narrowest)
    const tie = close[0]
    const loserId = (tie.winnerId === tie.playerOneId ? tie.playerTwoId : tie.playerOneId) as number
    const high = Math.max(tie.playerOneAggregate as number, tie.playerTwoAggregate as number)
    const low = Math.min(tie.playerOneAggregate as number, tie.playerTwoAggregate as number)
    awards.push({
      key: 'closest-tie',
      title: 'Closest knockout tie',
      description: 'Narrowest winning margin in the knockout rounds',
      managerIds: [...new Set(close.map((entry) => entry.winnerId as number))],
      value: `${high}–${low}`,
      detail: close.length === 1
        ? `v ${nameOf(loserId)} · ${STAGE_LABEL[tie.stage]}${narrowest === 0 ? ', decided on the tie-break' : ''}`
        : `A margin of ${narrowest}, in ${close.length} ties`,
    })
  }

  return awards
}

/**
 * Turns an archived tournament's source data into its display record. Pure: the same source
 * always gives the same record, so the record can be rebuilt when a provisional gameweek is confirmed.
 */
export function buildArchiveRecord(source: ArchiveSource): ArchiveRecord {
  const resolved = resolveTournament({
    players: source.players,
    fixtures: source.fixtures,
    knockoutTies: source.knockoutTies,
    scores: source.scores,
    qualifyPerGroup: source.qualifyPerGroup,
  })
  const resultById = new Map(resolved.results.map((result) => [result.fixtureId, result]))
  const tieResultById = new Map(resolved.ties.map((tie) => [tie.tieId, tie]))

  const fixtures: ArchiveFixture[] = source.fixtures.map((fixture) => {
    const result = resultById.get(fixture.id)
    return {
      ...fixture,
      homeScore: result?.homeScore ?? null,
      awayScore: result?.awayScore ?? null,
      winnerId: result?.winnerId ?? null,
      draw: result?.draw ?? false,
      status: result?.status ?? 'scheduled',
    }
  })

  const drawn = source.knockoutTies.filter((tie) => tie.playerOneId != null && tie.playerTwoId != null)
  const ties: ArchiveTie[] = drawn.map((tie) => {
    const result = tieResultById.get(tie.id)
    // A tie level on aggregate was settled on goals fetched from FPL at the time. Whoever was
    // drawn into the next round is the authority on who won it.
    const next = KNOCKOUT_STAGES[KNOCKOUT_STAGES.indexOf(tie.stage) + 1]
    let winnerId = result?.winnerId ?? null
    if (next && stageIsDrawn(source.knockoutTies, next)) {
      const through = [tie.playerOneId, tie.playerTwoId].filter((id) =>
        drawn.some((entry) => entry.stage === next && (entry.playerOneId === id || entry.playerTwoId === id)),
      )
      if (through.length === 1) winnerId = through[0]
    }
    return {
      id: tie.id,
      stage: tie.stage,
      playerOneId: tie.playerOneId,
      playerTwoId: tie.playerTwoId,
      playerOneAggregate: result?.playerOneAggregate ?? null,
      playerTwoAggregate: result?.playerTwoAggregate ?? null,
      winnerId,
      decidedByTiebreak: result?.decidedByTiebreak ?? false,
      status: result?.status ?? 'scheduled',
      fixtureIds: [tie.firstLegFixtureId, tie.secondLegFixtureId].filter((id): id is string =>
        Boolean(id) && source.fixtures.some((fixture) => fixture.id === id),
      ),
    }
  })

  const managers: ArchiveManager[] = source.players.map((player) => {
    const stages = drawn
      .filter((tie) => tie.playerOneId === player.id || tie.playerTwoId === player.id)
      .map((tie) => STAGE_ORDER.indexOf(tie.stage))
    return {
      ...player,
      reached: STAGE_ORDER[Math.max(0, ...stages)],
      champion: source.outcome.championIds.includes(player.id),
    }
  })

  const playedGameweeks = fixtures
    .filter((fixture) => fixture.status !== 'scheduled')
    .map((fixture) => fixture.fplGameweek)
  const tournamentGameweeks = new Set(source.fixtures.map((fixture) => fixture.fplGameweek))

  return {
    slug: source.slug,
    title: source.title,
    name: source.name,
    season: source.season,
    edition: source.edition,
    archivedAt: source.archivedAt,
    firstGameweek: playedGameweeks.length ? Math.min(...playedGameweeks) : 0,
    lastGameweek: playedGameweeks.length ? Math.max(...playedGameweeks) : 0,
    provisionalGameweeks: Object.entries(source.scores)
      .filter(([gameweek, archive]) => archive?.provisional && tournamentGameweeks.has(Number(gameweek)))
      .map(([gameweek]) => Number(gameweek))
      .sort((left, right) => left - right),
    outcome: source.outcome,
    managers,
    matchdays: source.matchdays,
    fixtures,
    standings: resolved.standings,
    ties,
    awards: buildAwards(source, fixtures, resolved.standings, ties),
  }
}
