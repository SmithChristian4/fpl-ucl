import { competition } from '../data/competition'
import { fixtures as groupFixtures } from '../data/fixtures'
import { matchdays } from '../data/matchdays'
import { players } from '../data/players'
import type { FrozenScoresFile } from '../lib/types/competition'
import { refreshArchives } from './lib/archive'
import { FILES, hasFlag, readJson, writeJson } from './lib/files'
import { loadFplContext } from './lib/fpl'
import { freezeGameweeks } from './lib/freeze'
import { drawNextRound } from './lib/knockout'

/**
 * The whole weekly routine in one command:
 *
 *   1. Finalise any archived tournament that was closed on provisional scores.
 *   2. Freeze every finished gameweek of the current tournament.
 *   3. Draw the next knockout round (including the final) if the round before it is complete.
 *
 *   npm run weekly                    wait for FPL to data-check a gameweek before using it
 *   npm run weekly -- --provisional   freeze and draw as soon as every match has finished
 *
 * It only writes files. Review the changes, commit, then `npm run deploy`.
 */
async function main() {
  const provisional = hasFlag('provisional')
  const log = (line: string) => console.log(line)
  const context = await loadFplContext()

  const archivesChanged = await refreshArchives(context, log)

  const scores = readJson<FrozenScoresFile>(FILES.frozenScores, {})
  const scoresChanged = await freezeGameweeks(
    scores,
    players,
    matchdays.map((entry) => entry.fplGameweek),
    context,
    { provisional, log },
  )
  if (scoresChanged) writeJson(FILES.frozenScores, scores)
  else log('Scores: nothing new to freeze')

  const drew = await drawNextRound(
    {
      players,
      groupFixtures,
      matchdays,
      qualifyPerGroup: competition.groupStage.qualifyPerGroup,
      scores,
    },
    { provisional, log },
  )

  log('')
  if (archivesChanged || scoresChanged || drew) {
    log('Files changed. Review with `git status`, commit, then `npm run deploy`.')
  }
  else {
    log('Nothing changed.')
  }
}

void main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
