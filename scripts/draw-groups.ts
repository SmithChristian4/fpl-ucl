import { groupIds } from '../data/competition'
import { roster } from '../data/roster'
import type { GroupId } from '../lib/types/competition'
import { FILES, hasFlag, readJson, writeJson } from './lib/files'
import { secureRandom } from './lib/fpl'

/**
 * The group draw for a new tournament. Run once, after data/roster.ts is final:
 *
 *   npm run draw:groups
 *   npm run generate:fixtures
 *
 * Every name goes into one pot. Names are drawn one at a time and dealt across Groups A to H
 * in turn. Each group's Matchday 1 pairings and who is at home are then drawn too.
 * The result is saved to data/draw.json and never randomised again; the /draw page replays it.
 */
interface DrawFile {
  drawnAt: string | null
  order: number[]
  matchday1: Partial<Record<GroupId, Array<[number, number]>>>
}

function shuffle<T>(items: T[]) {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(secureRandom() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j], copy[i]]
  }
  return copy
}

const perGroup = roster.length / groupIds.length
if (perGroup !== 4) {
  throw new Error(`The draw needs ${groupIds.length * 4} managers in data/roster.ts; found ${roster.length}.`)
}
if (new Set(roster.map((entry) => entry.id)).size !== roster.length) {
  throw new Error('data/roster.ts has a duplicate manager id.')
}

const existing = readJson<DrawFile>(FILES.draw, { drawnAt: null, order: [], matchday1: {} })
if (existing.order.length && !hasFlag('force')) {
  throw new Error('data/draw.json already holds a draw. Redrawing changes every group; pass --force only if the league agreed to it.')
}

const order = shuffle(roster.map((entry) => entry.id))
const matchday1: DrawFile['matchday1'] = {}
for (const [index, group] of groupIds.entries()) {
  const members = shuffle(order.filter((_, position) => position % groupIds.length === index))
  matchday1[group] = [[members[0], members[1]], [members[2], members[3]]]
}

writeJson(FILES.draw, { drawnAt: new Date().toISOString(), order, matchday1 } satisfies DrawFile)

const nameOf = (id: number) => roster.find((entry) => entry.id === id)?.name ?? String(id)
for (const [index, group] of groupIds.entries()) {
  const members = order.filter((_, position) => position % groupIds.length === index)
  console.log(`Group ${group}: ${members.map(nameOf).join(', ')}`)
  for (const [home, away] of matchday1[group] ?? []) console.log(`  MD1: ${nameOf(home)} v ${nameOf(away)}`)
}
console.log('\nWrote data/draw.json. Now run `npm run generate:fixtures`.')
