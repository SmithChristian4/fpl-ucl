import type { CompetitionPlayer, GroupId } from '../lib/types/competition'
import { groupIds } from './competition'
import draw from './draw.json'
import { roster } from './roster'

/**
 * The tournament's managers with the group each was drawn into.
 *
 * Edit data/roster.ts to change who is taking part. Groups come from the saved draw in
 * data/draw.json (`npm run draw:groups`): the names were drawn one at a time and dealt
 * across Groups A to H in turn, so the nth name drawn is in group n mod 8.
 */
const drawOrder = draw.order as number[]

function drawnGroup(id: number): GroupId {
  const position = drawOrder.indexOf(id)
  if (position === -1) {
    throw new Error(`Manager ${id} is in data/roster.ts but not in data/draw.json. Run \`npm run draw:groups\`.`)
  }
  return groupIds[position % groupIds.length]
}

export const players: CompetitionPlayer[] = roster
  .map((entry) => ({ ...entry, group: drawnGroup(entry.id) }))
  .sort((left, right) => {
    const leftPosition = drawOrder.indexOf(left.id)
    const rightPosition = drawOrder.indexOf(right.id)
    return (leftPosition % groupIds.length) - (rightPosition % groupIds.length) || leftPosition - rightPosition
  })

export const playerById = new Map(players.map((player) => [player.id, player]))

export function getPlayer(id: number) {
  const player = playerById.get(id)
  if (!player) {
    throw new Error(`Unknown competition player id: ${id}`)
  }
  return player
}

export function playersInGroup(group: GroupId) {
  return players.filter((player) => player.group === group)
}

export const groups: Record<GroupId, number[]> = Object.fromEntries(
  groupIds.map((group) => [group, playersInGroup(group).map((player) => player.id)]),
) as Record<GroupId, number[]>
