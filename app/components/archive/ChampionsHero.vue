<script setup lang="ts">
import { PartyPopper, Trophy } from '@lucide/vue'
import { STAGE_LABEL } from '../../../lib/engine/stages'
import type { ArchiveManager, ArchiveRecord } from '../../../lib/types/archive'

const props = defineProps<{
  record: ArchiveRecord
}>()

defineEmits<{
  celebrate: []
}>()

const champions = computed(() => props.record.managers.filter((manager) => manager.champion))
const shared = computed(() => props.record.outcome.type === 'shared')
const names = computed(() => new Map(props.record.managers.map((manager) => [manager.id, manager.name])))

/** The knockout ties a champion won on the way, in the order they were played. */
function road(champion: ArchiveManager) {
  return props.record.ties
    .filter((tie) => tie.winnerId === champion.id && tie.playerOneAggregate != null && tie.playerTwoAggregate != null)
    .map((tie) => {
      const isOne = tie.playerOneId === champion.id
      const opponentId = isOne ? tie.playerTwoId : tie.playerOneId
      return {
        id: tie.id,
        stage: STAGE_LABEL[tie.stage],
        opponent: opponentId == null ? '' : names.value.get(opponentId) ?? '',
        score: isOne
          ? `${tie.playerOneAggregate}–${tie.playerTwoAggregate}`
          : `${tie.playerTwoAggregate}–${tie.playerOneAggregate}`,
      }
    })
}
</script>

<template>
  <section class="relative overflow-hidden rounded-md border border-star/40 bg-linear-to-b from-star/15 via-navy-800/90 to-navy-900 px-4 py-8 text-center shadow-card sm:px-8 sm:py-12">
    <Trophy class="mx-auto size-12 text-star sm:size-14" aria-hidden="true" />
    <p class="mt-4 font-stats text-kicker tracking-kicker text-cyan uppercase">
      {{ record.name }} · {{ record.season }} · {{ record.title }}
    </p>
    <p class="mt-2 font-stats text-label tracking-kicker text-star uppercase">
      Congratulations to the {{ shared ? 'joint champions' : 'champion' }}
    </p>

    <div class="mt-5 grid gap-6" :class="champions.length > 1 ? 'sm:grid-cols-2' : ''">
      <div v-for="champion in champions" :key="champion.id">
        <h2 class="font-display text-2xl tracking-display text-white uppercase sm:text-3xl">
          {{ champion.name }}
        </h2>
        <p class="mt-1 font-stats text-kicker tracking-kicker text-silver uppercase">
          Group {{ champion.group }}
        </p>
        <ul class="mt-3 space-y-1 font-stats text-label text-silver">
          <li v-for="step in road(champion)" :key="step.id">
            {{ step.stage }}: beat {{ step.opponent }}
            <span class="text-white tabular-nums">{{ step.score }}</span>
          </li>
        </ul>
      </div>
    </div>

    <p v-if="record.outcome.note" class="mx-auto mt-6 max-w-xl text-sm leading-6 text-silver">
      {{ record.outcome.note }}
    </p>

    <button
      type="button"
      class="mt-6 inline-flex items-center gap-2 rounded-sm border border-star/40 bg-star/10 px-4 py-2 font-stats text-kicker tracking-kicker text-star uppercase transition-colors hover:bg-star/20 motion-reduce:hidden"
      @click="$emit('celebrate')"
    >
      <PartyPopper class="size-4" aria-hidden="true" />
      Celebrate again
    </button>
  </section>
</template>
