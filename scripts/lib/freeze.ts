import { archiveIsComplete } from '../../lib/engine/archive'
import { projectedCompetitionPoints } from '../../lib/engine/provisional'
import type { CompetitionPlayer, FplGameweekScore, FrozenScoresFile } from '../../lib/types/competition'
import { normaliseGameweekScore } from '../../server/utils/fpl'
import { gameweekMatchesDone, loadLiveStats, loadPicks, type FplContext } from './fpl'

/**
 * `official` trusts FPL's own gameweek total. `projected` is for a gameweek FPL has not closed
 * yet: its total does not include auto-subs, so they are worked out from minutes played.
 */
export type ScoreMode = 'official' | 'projected'

function unavailable(player: CompetitionPlayer, gameweek: number): FplGameweekScore {
  return {
    managerId: player.id,
    fplId: player.fplId,
    gameweek,
    points: 0,
    transferCost: 0,
    netPoints: 0,
    available: false,
    frozen: true,
  }
}

export async function scoreGameweek(
  roster: CompetitionPlayer[],
  gameweek: number,
  mode: ScoreMode,
  context: FplContext,
  finishedByTeam = new Map<number, boolean>(),
): Promise<FplGameweekScore[]> {
  const live = await loadLiveStats(gameweek)
  const scores: FplGameweekScore[] = []

  for (const player of roster) {
    if (!player.fplId) {
      scores.push(unavailable(player, gameweek))
      continue
    }
    const payload = await loadPicks(player.fplId, gameweek).catch(() => null)
    if (mode === 'official' || !payload?.entry_history || !payload.picks?.length) {
      scores.push({ ...normaliseGameweekScore(player.id, player.fplId, gameweek, payload, live), frozen: true })
      continue
    }
    const points = projectedCompetitionPoints(
      payload.picks.map((pick) => ({
        element: pick.element,
        position: pick.position,
        multiplier: pick.multiplier,
        isCaptain: pick.is_captain,
        isViceCaptain: pick.is_vice_captain,
      })),
      payload.active_chip ?? null,
      live,
      finishedByTeam,
      context.catalogue,
    )
    const transferCost = payload.entry_history.event_transfers_cost ?? 0
    scores.push({
      managerId: player.id,
      fplId: player.fplId,
      gameweek,
      points,
      transferCost,
      netPoints: points - transferCost,
      available: true,
      frozen: true,
    })
  }

  return scores
}

function scoreChanges(roster: CompetitionPlayer[], before: FplGameweekScore[], after: FplGameweekScore[]) {
  const previous = new Map(before.map((score) => [score.managerId, score]))
  return after
    .filter((score) => previous.get(score.managerId)?.netPoints !== score.netPoints)
    .map((score) => {
      const name = roster.find((player) => player.id === score.managerId)?.name ?? `Manager ${score.managerId}`
      return `${name}: ${previous.get(score.managerId)?.netPoints ?? '–'} → ${score.netPoints}`
    })
}

export interface FreezeOptions {
  /** Freeze gameweeks whose matches are over even though FPL has not data-checked them. */
  provisional: boolean
  /** Re-freeze gameweeks that are already confirmed. */
  force?: boolean
  log: (line: string) => void
}

/**
 * Brings a frozen-scores file up to date for the given gameweeks, in place. Confirmed gameweeks
 * are left alone; provisional ones are replaced as soon as FPL has data-checked them.
 */
export async function freezeGameweeks(
  file: FrozenScoresFile,
  roster: CompetitionPlayer[],
  gameweeks: number[],
  context: FplContext,
  options: FreezeOptions,
) {
  let changed = false

  for (const gameweek of [...new Set(gameweeks)].sort((left, right) => left - right)) {
    const key = String(gameweek)
    const existing = file[key]
    const confirmed = Boolean(existing?.scores.length) && !existing.provisional
    if (confirmed && !options.force) continue

    const event = context.events.get(gameweek)
    if (!event || !(event.isCurrent || event.finished || event.dataChecked)) continue

    if (event.dataChecked) {
      const scores = await scoreGameweek(roster, gameweek, 'official', context)
      if (!archiveIsComplete(roster, scores)) {
        options.log(`GW${gameweek}: skipped, not every linked manager has a score`)
        continue
      }
      if (existing?.provisional) {
        const changes = scoreChanges(roster, existing.scores, scores)
        options.log(changes.length
          ? `GW${gameweek}: confirmed by FPL. ${changes.length} score(s) changed since the provisional freeze:`
          : `GW${gameweek}: confirmed by FPL. No scores changed since the provisional freeze.`)
        for (const change of changes) options.log(`  ${change}`)
      }
      else {
        options.log(`GW${gameweek}: frozen (confirmed by FPL)`)
      }
      file[key] = { frozenAt: new Date().toISOString(), scores }
      changed = true
      continue
    }

    if (!options.provisional) {
      options.log(existing?.provisional
        ? `GW${gameweek}: still provisional, FPL has not data-checked it yet`
        : `GW${gameweek}: not frozen, FPL has not data-checked it yet (add --provisional to freeze it now)`)
      continue
    }

    const matches = await gameweekMatchesDone(gameweek)
    if (!matches.done) {
      options.log(`GW${gameweek}: not frozen, ${matches.reason}`)
      continue
    }
    const mode: ScoreMode = event.finished ? 'official' : 'projected'
    const scores = await scoreGameweek(roster, gameweek, mode, context, matches.finishedByTeam)
    if (!archiveIsComplete(roster, scores)) {
      options.log(`GW${gameweek}: skipped, not every linked manager has a score`)
      continue
    }
    file[key] = { frozenAt: new Date().toISOString(), provisional: true, scores }
    changed = true
    options.log(mode === 'projected'
      ? `GW${gameweek}: frozen provisionally (FPL has not closed the gameweek, so auto-subs are projected)`
      : `GW${gameweek}: frozen provisionally (FPL has closed the gameweek but not data-checked it)`)
  }

  return changed
}
