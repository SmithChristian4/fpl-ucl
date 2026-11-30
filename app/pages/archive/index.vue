<script setup lang="ts">
import { ChevronRight, Trophy } from '@lucide/vue'
import { archives } from '../../../data/archive'

// Newest first.
const tournaments = [...archives].reverse().map((record) => ({
  record,
  champions: record.managers.filter((manager) => manager.champion).map((manager) => manager.name),
}))

useHead({
  title: 'Roll of honour · Champions League',
})

useSeoMeta({
  ogTitle: 'Roll of honour · Champions League',
  ogDescription: 'Every finished tournament: champions, groups, results and knockout brackets.',
})
</script>

<template>
  <div>
    <SectionHeading kicker="Past tournaments" title="Roll of honour" />

    <p v-if="!tournaments.length" class="max-w-2xl text-sm leading-6 text-silver">
      Finished tournaments appear here once they are archived.
    </p>

    <ul class="space-y-4">
      <li v-for="{ record, champions } in tournaments" :key="record.slug">
        <NuxtLink
          :to="`/archive/${record.slug}`"
          class="flex items-center gap-4 rounded-md border border-star/30 bg-linear-to-r from-star/10 to-navy-800/80 p-4 shadow-card transition hover:brightness-110 focus-visible:outline-2 sm:p-6"
        >
          <Trophy class="size-9 shrink-0 text-star sm:size-11" aria-hidden="true" />
          <div class="min-w-0 flex-1">
            <p class="font-stats text-kicker tracking-kicker text-cyan uppercase">
              {{ record.season }} · {{ record.title }} · GW {{ record.firstGameweek }}–{{ record.lastGameweek }}
            </p>
            <p class="mt-1 font-display text-lg tracking-wide text-white uppercase sm:text-2xl">
              {{ champions.join(' & ') }}
            </p>
            <p class="mt-1 font-stats text-label tracking-kicker text-star uppercase">
              {{ record.outcome.type === 'shared' ? 'Joint champions · title shared' : 'Champion' }}
            </p>
          </div>
          <ChevronRight class="size-5 shrink-0 text-silver" aria-hidden="true" />
        </NuxtLink>
      </li>
    </ul>
  </div>
</template>
