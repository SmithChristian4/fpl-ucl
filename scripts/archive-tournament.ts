import { existsSync } from 'node:fs'
import { competition } from '../data/competition'
import { fixtures as groupFixtures } from '../data/fixtures'
import { matchdays } from '../data/matchdays'
import { players } from '../data/players'
import { knockoutTieSlots, type KnockoutFile } from '../lib/engine/knockout-draw'
import type { ArchiveSource } from '../lib/types/archive'
import type { FrozenScoresFile } from '../lib/types/competition'
import { archivePaths, listArchiveSlugs, writeArchive } from './lib/archive'
import { argValue, FILES, hasFlag, readJson } from './lib/files'
import { resolveWithGoals } from './lib/knockout'

/**
 * Copies the current tournament into data/archive/<slug>/ so it stays on the site after the
 * live data files are reused for the next one. Run it before changing any of those files.
 *
 *   npm run archive:tournament -- --slug 2026-27-1 --title "Tournament 1"
 *   npm run archive:tournament -- --slug 2026-27-1 --title "Tournament 1" --champions 2,17 --shared
 *
 * --champions  manager ids; defaults to the winner of the final
 * --shared     the finalists split the title instead of playing the final
 * --note       a sentence shown under the champions
 * --force      overwrite an archive that already exists
 *
 * `npm run archive:tournament -- --rebuild` regenerates every archive's record.json from its
 * saved source.json. It does not read the live data files, so it is safe at any time.
 */
async function main() {
  if (hasFlag('rebuild')) {
    for (const existing of listArchiveSlugs()) {
      const record = writeArchive(readJson<ArchiveSource>(archivePaths(existing).source))
      console.log(`Rebuilt data/archive/${existing}/record.json (${record.title})`)
    }
    return
  }

  const slug = argValue('slug')
  if (!slug || !/^[a-z0-9-]+$/.test(slug)) {
    throw new Error('Pass --slug with lowercase letters, digits and hyphens, e.g. --slug 2026-27-1')
  }
  const paths = archivePaths(slug)
  if (existsSync(paths.source) && !hasFlag('force')) {
    throw new Error(`data/archive/${slug} already exists. Pass --force to overwrite it.`)
  }

  const knockout = readJson<KnockoutFile>(FILES.knockout, { fixtures: [], ties: [] })
  const scores = readJson<FrozenScoresFile>(FILES.frozenScores, {})
  const fixtures = [...groupFixtures, ...knockout.fixtures]
  const knockoutTies = knockoutTieSlots(knockout.ties)
  const qualifyPerGroup = competition.groupStage.qualifyPerGroup

  let championIds = (argValue('champions') ?? '')
    .split(',')
    .map((value) => Number(value.trim()))
    .filter((id) => Number.isInteger(id) && id > 0)
  if (!championIds.length) {
    const resolved = await resolveWithGoals({ players, fixtures, knockoutTies, scores, qualifyPerGroup })
    const winnerId = resolved.ties.find((tie) => tie.tieId === 'F-1')?.winnerId
    if (winnerId == null) {
      throw new Error('The final has no winner yet. Pass --champions with the manager id(s) to archive anyway.')
    }
    championIds = [winnerId]
  }
  for (const id of championIds) {
    if (!players.some((player) => player.id === id)) throw new Error(`Unknown manager id in --champions: ${id}`)
  }

  const source: ArchiveSource = {
    slug,
    title: argValue('title') ?? `Tournament ${competition.edition}`,
    name: competition.name,
    season: competition.season,
    edition: competition.edition,
    archivedAt: new Date().toISOString(),
    qualifyPerGroup,
    outcome: {
      type: hasFlag('shared') ? 'shared' : 'won',
      championIds,
      ...(argValue('note') ? { note: argValue('note') } : {}),
    },
    players,
    matchdays,
    fixtures,
    knockoutTies: knockoutTies.filter((tie) => tie.playerOneId != null && tie.playerTwoId != null),
    scores,
  }

  const record = writeArchive(source)
  const champions = record.managers.filter((manager) => manager.champion).map((manager) => manager.name)
  console.log(`Archived ${record.title} to data/archive/${slug}/`)
  console.log(`  Champions: ${champions.join(' & ')}${record.outcome.type === 'shared' ? ' (title shared)' : ''}`)
  console.log(`  ${record.fixtures.length} fixtures, GW${record.firstGameweek}–${record.lastGameweek}`)
  if (record.provisionalGameweeks.length) {
    console.log(`  GW${record.provisionalGameweeks.join(', GW')} is provisional. \`npm run weekly\` finalises it once FPL has data-checked it.`)
  }
}

void main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
