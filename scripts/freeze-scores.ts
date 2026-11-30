import { matchdays } from '../data/matchdays'
import { players } from '../data/players'
import type { FrozenScoresFile } from '../lib/types/competition'
import { FILES, hasFlag, readJson, writeJson } from './lib/files'
import { loadFplContext } from './lib/fpl'
import { freezeGameweeks } from './lib/freeze'

/**
 * Freezes finished gameweeks into data/frozen-scores.json. `npm run weekly` does this and more;
 * this is the freeze step on its own.
 *
 *   npm run freeze:scores                    confirmed (data-checked) gameweeks only
 *   npm run freeze:scores -- --provisional   also gameweeks whose matches are all over
 *   npm run freeze:scores -- --force         re-freeze gameweeks that are already confirmed
 */
async function main() {
  const context = await loadFplContext()
  const file = readJson<FrozenScoresFile>(FILES.frozenScores, {})
  const changed = await freezeGameweeks(
    file,
    players,
    matchdays.map((entry) => entry.fplGameweek),
    context,
    { provisional: hasFlag('provisional'), force: hasFlag('force'), log: (line) => console.log(line) },
  )
  if (changed) writeJson(FILES.frozenScores, file)
  console.log(changed ? 'Wrote data/frozen-scores.json' : 'No gameweeks to freeze')
}

void main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
