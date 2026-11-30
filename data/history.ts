import { previousMeetings } from '../lib/engine/history'
import { archives } from './archive'
import { playerById } from './players'

/**
 * Fixtures two current managers played against each other in earlier tournaments.
 * Kept apart from data/honours.ts because it pulls in the full archive records.
 */
export function previousMeetingsBetween(leftPlayerId: number, rightPlayerId: number) {
  return previousMeetings(
    archives,
    playerById.get(leftPlayerId)?.fplId,
    playerById.get(rightPlayerId)?.fplId,
  )
}
