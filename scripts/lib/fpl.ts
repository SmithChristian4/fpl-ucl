import { randomInt } from 'node:crypto'
import { fixtureIsComplete, indexTeamFinished } from '../../lib/engine/club-fixtures'
import type { CataloguePlayer, LivePlayerStats } from '../../lib/types/squad'
import {
  FPL_BASE,
  type FplBootstrapResponse,
  type FplFixtureResponse,
  type FplLiveResponse,
  type FplPicksResponse,
} from '../../server/utils/fpl'

const headers = {
  'User-Agent': 'Mozilla/5.0 (compatible; FPL-UCL/1.0; +https://fpl-ucl.christian-8ee.workers.dev)',
  'Accept': 'application/json',
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export async function fetchJson<T>(path: string, attempts = 4): Promise<T> {
  let lastError: unknown
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    try {
      const response = await fetch(`${FPL_BASE}${path}`, { headers })
      if (response.ok) return await response.json() as T
      lastError = new Error(`FPL ${path} failed with ${response.status}`)
      if (response.status === 404) break
    }
    catch (error) {
      lastError = error
    }
    await wait(400 * 2 ** attempt)
  }
  throw lastError
}

export interface FplEventStatus {
  id: number
  finished: boolean
  dataChecked: boolean
  isCurrent: boolean
}

export interface FplContext {
  events: Map<number, FplEventStatus>
  catalogue: Map<number, CataloguePlayer>
}

export async function loadFplContext(): Promise<FplContext> {
  const bootstrap = await fetchJson<FplBootstrapResponse>('/bootstrap-static/')
  const events = new Map<number, FplEventStatus>()
  for (const event of bootstrap.events ?? []) {
    events.set(event.id, {
      id: event.id,
      finished: event.finished,
      dataChecked: event.data_checked,
      isCurrent: event.is_current,
    })
  }
  const catalogue = new Map<number, CataloguePlayer>()
  for (const element of bootstrap.elements ?? []) {
    const type = element.element_type
    catalogue.set(element.id, {
      id: element.id,
      webName: element.web_name,
      teamId: element.team,
      teamCode: 0,
      elementType: type === 2 || type === 3 || type === 4 ? type : 1,
      code: element.code,
    })
  }
  return { events, catalogue }
}

export async function loadLiveStats(gameweek: number) {
  const payload = await fetchJson<FplLiveResponse>(`/event/${gameweek}/live/`)
  const live = new Map<number, LivePlayerStats>()
  for (const element of payload.elements ?? []) {
    live.set(element.id, {
      minutes: element.stats?.minutes ?? 0,
      points: element.stats?.total_points ?? 0,
      goalsScored: element.stats?.goals_scored ?? 0,
      goalsConceded: element.stats?.goals_conceded ?? 0,
    })
  }
  return live
}

export function loadPicks(fplId: number, gameweek: number) {
  return fetchJson<FplPicksResponse>(`/entry/${fplId}/event/${gameweek}/picks/`)
}

export async function loadGameweekFixtures(gameweek: number) {
  return fetchJson<FplFixtureResponse[]>(`/fixtures/?event=${gameweek}`)
}

interface FplEventStatusResponse {
  status?: Array<{ bonus_added?: boolean, event?: number, date?: string }>
}

/**
 * Whether a gameweek's football is over: every match finished and bonus points added.
 * This is the earliest moment scores are worth freezing provisionally.
 */
export async function gameweekMatchesDone(gameweek: number) {
  const fixtures = await loadGameweekFixtures(gameweek)
  if (!fixtures.length) return { done: false, reason: 'FPL lists no matches for it', finishedByTeam: new Map<number, boolean>() }
  const finishedByTeam = indexTeamFinished(fixtures)
  const unfinished = fixtures.filter((fixture) => !fixtureIsComplete(fixture)).length
  if (unfinished) {
    return { done: false, reason: `${unfinished} match(es) still to finish`, finishedByTeam }
  }
  const status = await fetchJson<FplEventStatusResponse>('/event-status/')
  const days = (status.status ?? []).filter((day) => day.event === gameweek)
  if (days.some((day) => !day.bonus_added)) {
    return { done: false, reason: 'bonus points have not been added yet', finishedByTeam }
  }
  return { done: true, reason: '', finishedByTeam }
}

/** Uniform [0, 1) from the OS random source, for draws. */
export function secureRandom() {
  return randomInt(0, 2 ** 32) / 2 ** 32
}
