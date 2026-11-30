<script setup lang="ts">
import type { ArchiveFixture, ArchiveRecord } from '../../../lib/types/archive'

const props = defineProps<{
  fixture: ArchiveFixture
  record: ArchiveRecord
}>()

const names = computed(() => new Map(props.record.managers.map((manager) => [manager.id, manager.name])))
const played = computed(() => props.fixture.homeScore != null && props.fixture.awayScore != null)
</script>

<template>
  <li class="grid grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 py-2.5">
    <p
      class="min-w-0 truncate font-display text-[12px] tracking-wide uppercase sm:text-sm"
      :class="fixture.winnerId === fixture.homeId ? 'text-star' : 'text-white'"
    >
      {{ names.get(fixture.homeId) }}
    </p>
    <p v-if="played" class="font-stats text-base text-white tabular-nums sm:text-lg">
      {{ fixture.homeScore }}<span class="px-1 text-silver">–</span>{{ fixture.awayScore }}
    </p>
    <p v-else class="font-stats text-kicker tracking-kicker text-silver uppercase">
      Not played
    </p>
    <p
      class="min-w-0 truncate text-right font-display text-[12px] tracking-wide uppercase sm:text-sm"
      :class="fixture.winnerId === fixture.awayId ? 'text-star' : 'text-white'"
    >
      {{ names.get(fixture.awayId) }}
    </p>
  </li>
</template>
