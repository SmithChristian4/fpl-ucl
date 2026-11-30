import { competition } from '../data/competition'
import { fixtures as groupFixtures } from '../data/fixtures'
import { matchdays } from '../data/matchdays'
import { players } from '../data/players'
import type { FrozenScoresFile } from '../lib/types/competition'
import { FILES, hasFlag, readJson } from './lib/files'
import { drawNextRound } from './lib/knockout'

/**
 * Draws the next knockout round into data/knockout.json once the round before it is complete.
 * `npm run weekly` does this after freezing scores; this is the draw step on its own.
 *
 *   npm run draw:knockout                    draw from confirmed scores
 *   npm run draw:knockout -- --provisional   allow a draw from provisional scores
 *   npm run draw:knockout -- --dry-run       show the draw without writing it
 *
 * It is never imported by the website: a draw is run once and committed.
 */
async function main() {
  await drawNextRound(
    {
      players,
      groupFixtures,
      matchdays,
      qualifyPerGroup: competition.groupStage.qualifyPerGroup,
      scores: readJson<FrozenScoresFile>(FILES.frozenScores, {}),
    },
    { provisional: hasFlag('provisional'), dryRun: hasFlag('dry-run'), log: (line) => console.log(line) },
  )
}

void main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
