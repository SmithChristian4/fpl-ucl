<script setup lang="ts">
import { previousMeetingsBetween } from '../../../data/history'
import { getPlayer } from '../../../data/players'
import { STAGE_LABEL } from '../../../lib/engine/stages'
import type { PreviousMeeting } from '../../../lib/engine/history'

/** Head-to-head record from earlier tournaments. Renders nothing if the two have never met. */
const props = defineProps<{
  homeId: number
  awayId: number
}>()

const home = computed(() => getPlayer(props.homeId))
const away = computed(() => getPlayer(props.awayId))
const meetings = computed(() => previousMeetingsBetween(props.homeId, props.awayId))

const record = computed(() => ({
  home: meetings.value.filter((meeting) => meeting.outcome === 'left').length,
  draws: meetings.value.filter((meeting) => meeting.outcome === 'draw').length,
  away: meetings.value.filter((meeting) => meeting.outcome === 'right').length,
}))

function roundLabel(meeting: PreviousMeeting) {
  const leg = meeting.leg ? `, leg ${meeting.leg}` : ''
  return `${meeting.tournament} · ${STAGE_LABEL[meeting.stage]}${leg} · GW ${meeting.gameweek}`
}
</script>

<template>
  <section
    v-if="meetings.length"
    class="rounded-md border border-cyan/20 bg-navy-800/80 p-4 shadow-card"
    aria-label="Previous meetings"
  >
    <div class="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
      <h3 class="font-stats text-kicker tracking-kicker text-cyan uppercase">
        Previous meetings
      </h3>
      <p class="font-stats text-label text-silver">
        {{ home.name }} {{ record.home }} · Draws {{ record.draws }} · {{ away.name }} {{ record.away }}
      </p>
    </div>
    <ul class="divide-y divide-cyan/10">
      <li
        v-for="meeting in meetings"
        :key="`${meeting.slug}:${meeting.fixtureId}`"
        class="flex items-center justify-between gap-4 py-2"
      >
        <NuxtLink
          :to="`/archive/${meeting.slug}`"
          :prefetch="false"
          class="min-w-0 font-stats text-label text-silver hover:text-white"
        >
          {{ roundLabel(meeting) }}
        </NuxtLink>
        <p class="shrink-0 font-stats text-base tabular-nums">
          <span :class="meeting.outcome === 'left' ? 'text-star' : 'text-white'">{{ meeting.leftScore }}</span>
          <span class="text-silver">–</span>
          <span :class="meeting.outcome === 'right' ? 'text-star' : 'text-white'">{{ meeting.rightScore }}</span>
        </p>
      </li>
    </ul>
  </section>
</template>
