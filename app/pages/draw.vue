<script setup lang="ts">
import { ArrowRight, Pause, Play, RotateCcw, SkipForward } from '@lucide/vue'
import { competition, groupIds } from '../../data/competition'
import draw from '../../data/draw.json'
import { matchday1Fixtures } from '../../data/matchday1'
import { players } from '../../data/players'
import type { GroupId } from '../../lib/types/competition'

/**
 * Replays the group draw saved in data/draw.json, one name at a time. Nothing here is random:
 * the order was drawn once by `npm run draw:groups` and is the same one the rest of the site uses.
 */
const STEP_MS = 1500

const order = draw.order as number[]
const total = order.length
const perGroup = total / groupIds.length
const nameById = new Map(players.map((player) => [player.id, player.name]))

const revealed = ref(0)
const running = ref(false)
const confetti = ref<{ fire: () => void } | null>(null)
let timer: ReturnType<typeof setInterval> | undefined

const done = computed(() => revealed.value >= total)

function groupAt(position: number): GroupId {
  return groupIds[position % groupIds.length]
}

const current = computed(() => {
  if (!revealed.value) return null
  const position = revealed.value - 1
  return { id: order[position], group: groupAt(position), number: revealed.value }
})

const groupCards = computed(() =>
  groupIds.map((group, groupIndex) => ({
    group,
    slots: Array.from({ length: perGroup }, (_, slot) => {
      const position = slot * groupIds.length + groupIndex
      return position < revealed.value ? order[position] : null
    }),
  })),
)

// Alphabetical, so the pot gives nothing away about the order.
const pot = computed(() =>
  [...players]
    .sort((left, right) => left.name.localeCompare(right.name))
    .map((player) => ({ ...player, drawn: order.indexOf(player.id) < revealed.value })),
)

const openingFixtures = groupIds.map((group) => ({
  group,
  fixtures: matchday1Fixtures.filter((fixture) => fixture.group === group),
}))
const openingGameweek = matchday1Fixtures[0]?.fplGameweek

function stop() {
  running.value = false
  if (timer) clearInterval(timer)
  timer = undefined
}

function step() {
  if (revealed.value < total) revealed.value += 1
  if (revealed.value >= total) stop()
}

function start() {
  if (done.value) revealed.value = 0
  stop()
  running.value = true
  step()
  timer = setInterval(step, STEP_MS)
}

function skipToEnd() {
  stop()
  revealed.value = total
}

watch(done, (finished) => {
  if (finished) confetti.value?.fire()
})

onBeforeUnmount(stop)

useHead({
  title: `The draw · ${competition.name}`,
})

useSeoMeta({
  ogTitle: `The Tournament ${competition.edition} group draw`,
  ogDescription: `${total} managers, ${groupIds.length} groups. Watch the draw as it happened.`,
})
</script>

<template>
  <div>
    <ClientOnly>
      <ConfettiBurst ref="confetti" :auto="false" />
    </ClientOnly>

    <SectionHeading
      :kicker="`${competition.season} · Tournament ${competition.edition}`"
      title="The group draw"
    />

    <div
      class="mb-6 rounded-md border border-cyan/30 bg-navy-800/80 px-4 py-6 text-center shadow-card"
      aria-live="polite"
    >
      <div class="flex min-h-28 flex-col items-center justify-center">
        <Transition name="draw-pop" mode="out-in">
          <div v-if="done" key="done">
            <p class="font-display text-xl tracking-display text-white uppercase sm:text-2xl">
              The draw is complete
            </p>
            <p class="mx-auto mt-2 max-w-md text-sm leading-6 text-silver">
              Matchday 1 is FPL Gameweek {{ openingGameweek }}. The opening fixtures are below the groups.
            </p>
          </div>
          <div v-else-if="current" :key="current.id">
            <p class="font-stats text-kicker tracking-kicker text-silver uppercase">
              Name {{ current.number }} of {{ total }}
            </p>
            <p class="mt-2 font-display text-2xl tracking-display text-white uppercase sm:text-4xl">
              {{ nameById.get(current.id) }}
              <ChampionStar :player-id="current.id" />
            </p>
            <p
              class="mt-2 font-stats text-lg tracking-kicker uppercase"
              :class="groupTextClass[current.group]"
            >
              Group {{ current.group }}
            </p>
          </div>
          <div v-else key="intro">
            <p class="font-display text-xl tracking-display text-white uppercase sm:text-2xl">
              {{ total }} managers · {{ groupIds.length }} groups
            </p>
            <p class="mx-auto mt-2 max-w-md text-sm leading-6 text-silver">
              Every name went into one pot. They were drawn one at a time and dealt across Groups A to H in turn.
            </p>
          </div>
        </Transition>
      </div>

      <div class="mt-4 flex flex-wrap items-center justify-center gap-2">
        <button
          v-if="!running && !done"
          type="button"
          class="inline-flex items-center gap-2 rounded-sm bg-cyan px-4 py-2 font-stats text-label tracking-kicker text-navy-950 uppercase transition hover:brightness-110"
          @click="start"
        >
          <Play class="size-4" aria-hidden="true" />
          {{ revealed ? 'Resume' : 'Start the draw' }}
        </button>
        <button
          v-if="running"
          type="button"
          class="inline-flex items-center gap-2 rounded-sm border border-cyan/40 px-4 py-2 font-stats text-label tracking-kicker text-white uppercase transition-colors hover:bg-cyan/10"
          @click="stop"
        >
          <Pause class="size-4" aria-hidden="true" />
          Pause
        </button>
        <button
          v-if="!done"
          type="button"
          class="inline-flex items-center gap-2 rounded-sm border border-cyan/20 px-4 py-2 font-stats text-label tracking-kicker text-silver uppercase transition-colors hover:text-white"
          @click="skipToEnd"
        >
          <SkipForward class="size-4" aria-hidden="true" />
          Skip to the end
        </button>
        <button
          v-if="done"
          type="button"
          class="inline-flex items-center gap-2 rounded-sm border border-cyan/40 px-4 py-2 font-stats text-label tracking-kicker text-white uppercase transition-colors hover:bg-cyan/10"
          @click="start"
        >
          <RotateCcw class="size-4" aria-hidden="true" />
          Watch again
        </button>
      </div>
    </div>

    <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <section
        v-for="card in groupCards"
        :key="card.group"
        class="overflow-hidden rounded-md border bg-navy-800/80 shadow-card transition-colors duration-300"
        :class="!done && current?.group === card.group ? 'border-star/60' : 'border-cyan/20'"
      >
        <div class="flex items-center gap-2 border-b border-cyan/15 px-3 py-2">
          <GroupStripe :group="card.group" class="h-4" />
          <h3 class="font-display text-sm tracking-display text-white uppercase">
            Group {{ card.group }}
          </h3>
        </div>
        <ol class="divide-y divide-cyan/10">
          <li
            v-for="(id, slot) in card.slots"
            :key="slot"
            class="flex h-9 items-center gap-2 px-3"
          >
            <span class="w-3 font-stats text-kicker text-silver-dim">{{ slot + 1 }}</span>
            <Transition name="draw-slot">
              <span
                v-if="id != null"
                :key="id"
                class="min-w-0 truncate font-stats text-label"
                :class="!done && current?.id === id ? 'text-star' : 'text-white'"
              >
                {{ nameById.get(id) }}
                <ChampionStar :player-id="id" />
              </span>
            </Transition>
          </li>
        </ol>
      </section>
    </div>

    <section v-if="!done" class="mt-8" aria-label="Names still in the pot">
      <h3 class="mb-3 font-stats text-kicker tracking-kicker text-cyan uppercase">
        In the pot · {{ total - revealed }} left
      </h3>
      <ul class="flex flex-wrap gap-1.5">
        <li
          v-for="entry in pot"
          :key="entry.id"
          class="rounded-sm border border-cyan/15 bg-navy-900 px-2 py-1 font-stats text-label transition-opacity duration-500"
          :class="entry.drawn ? 'text-silver-dim line-through opacity-30' : 'text-silver'"
        >
          {{ entry.name }}
        </li>
      </ul>
    </section>

    <section v-else class="mt-8">
      <h3 class="mb-3 font-stats text-kicker tracking-kicker text-cyan uppercase">
        Matchday 1 · FPL Gameweek {{ openingGameweek }}
      </h3>
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div
          v-for="entry in openingFixtures"
          :key="entry.group"
          class="rounded-md border border-cyan/20 bg-navy-800/80 px-3 py-2 shadow-card"
        >
          <p class="font-stats text-kicker tracking-kicker uppercase" :class="groupTextClass[entry.group]">
            Group {{ entry.group }}
          </p>
          <p
            v-for="fixture in entry.fixtures"
            :key="fixture.id"
            class="mt-1 font-stats text-label text-white"
          >
            {{ nameById.get(fixture.homeId) }}
            <span class="text-silver">v</span>
            {{ nameById.get(fixture.awayId) }}
          </p>
        </div>
      </div>
      <div class="mt-6 flex flex-wrap gap-4">
        <NuxtLink
          to="/groups"
          class="inline-flex items-center gap-1.5 font-stats text-kicker tracking-kicker text-cyan uppercase hover:text-white"
        >
          Group tables
          <ArrowRight class="size-3.5" aria-hidden="true" />
        </NuxtLink>
        <NuxtLink
          to="/fixtures"
          class="inline-flex items-center gap-1.5 font-stats text-kicker tracking-kicker text-cyan uppercase hover:text-white"
        >
          All fixtures
          <ArrowRight class="size-3.5" aria-hidden="true" />
        </NuxtLink>
      </div>
    </section>
  </div>
</template>

<style scoped>
.draw-pop-enter-active {
  transition: transform 0.35s cubic-bezier(0.2, 1.4, 0.4, 1), opacity 0.25s ease-out;
}

.draw-pop-leave-active {
  transition: opacity 0.12s ease-in;
}

.draw-pop-enter-from {
  opacity: 0;
  transform: scale(0.8) translateY(0.5rem);
}

.draw-pop-leave-to {
  opacity: 0;
}

.draw-slot-enter-active {
  transition: transform 0.4s ease-out, opacity 0.4s ease-out;
}

.draw-slot-enter-from {
  opacity: 0;
  transform: translateY(-0.4rem);
}

@media (prefers-reduced-motion: reduce) {
  .draw-pop-enter-active,
  .draw-pop-leave-active,
  .draw-slot-enter-active {
    transition: none;
  }
}
</style>
