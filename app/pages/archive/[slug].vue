<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue'
import { archives } from '../../../data/archive'
import { STAGE_ORDER } from '../../../lib/engine/stages'
import type { ArchiveManager } from '../../../lib/types/archive'
import type { GroupId, Stage } from '../../../lib/types/competition'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

const route = useRoute()
const record = archives.find((entry) => entry.slug === String(route.params.slug ?? ''))

if (!record) {
  throw createError({ statusCode: 404, statusMessage: 'Tournament not found' })
}

const confetti = ref<{ fire: () => void } | null>(null)
const tab = ref<'knockout' | 'groups' | 'results' | 'honours'>('knockout')

const groupIds = Object.keys(record.standings).sort() as GroupId[]
const names = new Map(record.managers.map((manager) => [manager.id, manager.name]))
const champions = record.managers.filter((manager) => manager.champion)
const championNames = champions.map((manager) => manager.name).join(' & ')

const ROUND_TITLE: Record<Exclude<Stage, 'group'>, string> = {
  'final': 'Final',
  'semi-final': 'Semi-finals',
  'quarter-final': 'Quarter-finals',
  'round-of-16': 'Round of 16',
}

// Latest round first, so the final leads the page.
const rounds = (Object.keys(ROUND_TITLE) as Array<Exclude<Stage, 'group'>>)
  .map((stage) => ({
    stage,
    title: ROUND_TITLE[stage],
    ties: record.ties.filter((tie) => tie.stage === stage),
  }))
  .filter((round) => round.ties.length)

const selectedMatchday = ref(record.matchdays[0]?.matchday ?? 1)
const selectedMap = computed(() => record.matchdays.find((entry) => entry.matchday === selectedMatchday.value))
const fixtureSections = computed(() => {
  const visible = record.fixtures.filter((fixture) => fixture.matchday === selectedMatchday.value)
  const grouped = groupIds
    .map((group) => ({
      title: `Group ${group}`,
      fixtures: visible.filter((fixture) => fixture.group === group),
    }))
    .filter((section) => section.fixtures.length)
  const knockout = visible.filter((fixture) => fixture.stage !== 'group')
  return knockout.length ? [...grouped, { title: 'Knockout', fixtures: knockout }] : grouped
})

const FINISH_TITLE: Record<Stage, string> = {
  'final': 'Runners-up',
  'semi-final': 'Semi-finalists',
  'quarter-final': 'Quarter-finalists',
  'round-of-16': 'Round of 16',
  'group': 'Group stage',
}

/** Everyone who took part, bucketed by how far they got. */
const finishes = [
  {
    title: record.outcome.type === 'shared' ? 'Joint champions' : 'Champion',
    managers: champions,
    gold: true,
  },
  ...[...STAGE_ORDER].reverse().map((stage) => ({
    title: FINISH_TITLE[stage],
    managers: record.managers.filter((manager) => !manager.champion && manager.reached === stage),
    gold: false,
  })),
].filter((bucket) => bucket.managers.length)

function managerNames(ids: number[]) {
  return ids.map((id) => names.get(id) ?? '').join(' & ')
}

function byName(managers: ArchiveManager[]) {
  return [...managers].sort((left, right) => left.name.localeCompare(right.name))
}

const tabClass = 'rounded-sm border-transparent px-3 py-1.5 font-stats text-kicker tracking-kicker text-silver uppercase data-[state=active]:bg-cyan/20 data-[state=active]:text-white data-[state=active]:shadow-none'
const matchdayTabClass = 'rounded-sm px-3 py-2 font-stats text-kicker tracking-kicker uppercase data-[state=active]:bg-navy-700 data-[state=active]:text-cyan'

useHead({
  title: `${record.title} · ${record.name}`,
})

useSeoMeta({
  ogTitle: `${record.title} champions: ${championNames}`,
  ogDescription: `The full record of ${record.title}: groups, every result, the knockout bracket and the honours.`,
})
</script>

<template>
  <div>
    <ClientOnly>
      <ConfettiBurst ref="confetti" />
    </ClientOnly>

    <NuxtLink
      to="/archive"
      class="mb-4 inline-flex items-center gap-2 font-stats text-kicker tracking-kicker text-silver uppercase hover:text-cyan"
    >
      <ArrowLeft class="size-4" />
      Roll of honour
    </NuxtLink>

    <ArchiveChampionsHero
      class="mb-6"
      :record="record"
      @celebrate="confetti?.fire()"
    />

    <SectionHeading
      :kicker="`${record.season} · Gameweeks ${record.firstGameweek}–${record.lastGameweek}`"
      title="The full record"
    />

    <p
      v-if="record.provisionalGameweeks.length"
      class="mb-6 rounded-md border border-provisional/30 bg-provisional/10 px-4 py-3 text-sm leading-6 text-silver"
    >
      Gameweek {{ record.provisionalGameweeks.join(', ') }} scores are provisional until FPL finishes checking
      {{ record.provisionalGameweeks.length > 1 ? 'those gameweeks' : 'that gameweek' }}.
      They will be confirmed here once it does.
    </p>

    <Tabs v-model="tab" class="gap-4">
      <TabsList class="h-auto w-full grid grid-cols-2 gap-1 rounded-md border border-cyan/20 bg-navy-900/80 p-1 sm:grid-cols-4 sm:w-fit">
        <TabsTrigger value="knockout" :class="tabClass">
          Knockout
        </TabsTrigger>
        <TabsTrigger value="groups" :class="tabClass">
          Groups
        </TabsTrigger>
        <TabsTrigger value="results" :class="tabClass">
          Results
        </TabsTrigger>
        <TabsTrigger value="honours" :class="tabClass">
          Honours
        </TabsTrigger>
      </TabsList>

      <TabsContent value="knockout" class="space-y-8">
        <section v-for="round in rounds" :key="round.stage" class="space-y-3">
          <h3 class="font-stats text-kicker tracking-kicker text-cyan uppercase">
            {{ round.title }}
          </h3>
          <div :class="round.stage === 'final' ? 'grid gap-3' : 'grid gap-3 md:grid-cols-2'">
            <ArchiveTieCard
              v-for="tie in round.ties"
              :key="tie.id"
              :tie="tie"
              :record="record"
            />
          </div>
        </section>
      </TabsContent>

      <TabsContent value="groups">
        <p class="mb-4 text-sm text-silver">
          Final tables. The top two in each group went through to the Round of 16.
        </p>
        <div class="grid gap-6 xl:grid-cols-2">
          <ArchiveGroupTable
            v-for="group in groupIds"
            :key="group"
            :group="group"
            :rows="record.standings[group]"
            :record="record"
          />
        </div>
      </TabsContent>

      <TabsContent value="results" class="space-y-4">
        <Tabs :model-value="String(selectedMatchday)" @update:model-value="selectedMatchday = Number($event)">
          <TabsList class="h-auto w-full flex-wrap justify-start rounded-md bg-navy-900 p-1">
            <TabsTrigger
              v-for="entry in record.matchdays"
              :key="entry.matchday"
              :value="String(entry.matchday)"
              :class="matchdayTabClass"
            >
              {{ entry.stage === 'group' ? `MD${entry.matchday}` : entry.label }}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        <p class="font-stats text-label text-silver">
          {{ selectedMap?.label }} · FPL Gameweek {{ selectedMap?.fplGameweek }}
        </p>
        <section v-for="section in fixtureSections" :key="section.title" class="space-y-2">
          <h3 class="font-stats text-kicker tracking-kicker text-cyan uppercase">
            {{ section.title }}
          </h3>
          <ul class="divide-y divide-cyan/10 overflow-hidden rounded-md border border-cyan/20 bg-navy-800/80 shadow-card">
            <ArchiveFixtureLine
              v-for="fixture in section.fixtures"
              :key="fixture.id"
              :fixture="fixture"
              :record="record"
            />
          </ul>
        </section>
      </TabsContent>

      <TabsContent value="honours" class="space-y-8">
        <section class="space-y-3">
          <h3 class="font-stats text-kicker tracking-kicker text-cyan uppercase">
            Awards
          </h3>
          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div
              v-for="award in record.awards"
              :key="award.key"
              class="rounded-md border border-cyan/20 bg-navy-800/80 p-4 shadow-card"
            >
              <p class="font-stats text-kicker tracking-kicker text-star uppercase">
                {{ award.title }}
              </p>
              <p class="mt-2 font-display text-base tracking-wide text-white uppercase">
                {{ managerNames(award.managerIds) }}
              </p>
              <p class="mt-1 font-stats text-2xl leading-none text-white tabular-nums">
                {{ award.value }}
              </p>
              <p class="mt-2 font-stats text-label text-silver">
                {{ award.detail }}
              </p>
              <p class="mt-1 text-xs text-silver-dim">
                {{ award.description }}
              </p>
            </div>
          </div>
        </section>

        <section class="space-y-3">
          <h3 class="font-stats text-kicker tracking-kicker text-cyan uppercase">
            How far everyone got
          </h3>
          <dl class="divide-y divide-cyan/10 overflow-hidden rounded-md border border-cyan/20 bg-navy-800/80 shadow-card">
            <div
              v-for="bucket in finishes"
              :key="bucket.title"
              class="grid gap-1 px-4 py-3 sm:grid-cols-[11rem_1fr] sm:gap-4"
            >
              <dt
                class="font-stats text-kicker tracking-kicker uppercase"
                :class="bucket.gold ? 'text-star' : 'text-silver'"
              >
                {{ bucket.title }}
              </dt>
              <dd class="text-sm leading-6" :class="bucket.gold ? 'text-star' : 'text-white'">
                {{ byName(bucket.managers).map((manager) => manager.name).join(', ') }}
              </dd>
            </div>
          </dl>
        </section>
      </TabsContent>
    </Tabs>
  </div>
</template>
