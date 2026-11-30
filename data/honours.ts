import { titlesForFplId, type ChampionTitle } from '../lib/engine/history'
import champions from './archive/champions.json'
import { playerById } from './players'

/** Winners of every archived tournament, oldest first. Generated with the archive. */
export const championTitles = champions as ChampionTitle[]

/** Titles a manager in the current tournament has won before. */
export function titlesFor(playerId: number) {
  return titlesForFplId(championTitles, playerById.get(playerId)?.fplId)
}

/** The reigning champions: whoever won the most recently archived tournament. */
export function titleHolders() {
  const latest = championTitles.at(-1)?.slug
  return championTitles.filter((title) => title.slug === latest)
}
