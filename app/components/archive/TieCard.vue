<script setup lang="ts">
import type { ArchiveRecord, ArchiveTie } from '../../../lib/types/archive'
import { Card, CardContent } from '@/components/ui/card'

const props = defineProps<{
  tie: ArchiveTie
  record: ArchiveRecord
}>()

const names = computed(() => new Map(props.record.managers.map((manager) => [manager.id, manager])))

/** The final of a shared title was never played, so both finalists are shown as winners. */
const sharedFinal = computed(() => props.tie.stage === 'final' && props.record.outcome.type === 'shared')

const sides = computed(() =>
  [
    { id: props.tie.playerOneId, aggregate: props.tie.playerOneAggregate },
    { id: props.tie.playerTwoId, aggregate: props.tie.playerTwoAggregate },
  ].map((side) => {
    const manager = side.id == null ? undefined : names.value.get(side.id)
    return {
      ...side,
      name: manager?.name ?? 'TBD',
      group: manager?.group ?? '',
      winner: sharedFinal.value || (side.id != null && side.id === props.tie.winnerId),
    }
  }),
)

const legs = computed(() =>
  props.tie.fixtureIds
    .map((id) => props.record.fixtures.find((fixture) => fixture.id === id))
    .filter((fixture) => fixture != null && fixture.homeScore != null && fixture.awayScore != null)
    .map((fixture) => ({
      id: fixture!.id,
      label: fixture!.leg ? `Leg ${fixture!.leg} · GW ${fixture!.fplGameweek}` : `GW ${fixture!.fplGameweek}`,
      home: names.value.get(fixture!.homeId)?.name ?? '',
      away: names.value.get(fixture!.awayId)?.name ?? '',
      homeScore: fixture!.homeScore,
      awayScore: fixture!.awayScore,
    })),
)
</script>

<template>
  <Card
    class="gap-0 rounded-md bg-navy-800/80 py-0 shadow-card"
    :class="sharedFinal ? 'border-star/40' : 'border-cyan/20'"
  >
    <CardContent class="p-4">
      <div class="space-y-3">
        <div
          v-for="side in sides"
          :key="side.id ?? side.name"
          class="flex items-center justify-between gap-4"
        >
          <div class="min-w-0">
            <p
              class="font-display text-base tracking-wide uppercase"
              :class="side.winner ? 'text-star' : 'text-white'"
            >
              {{ side.name }}
            </p>
            <p class="font-stats text-kicker tracking-kicker text-silver uppercase">
              Group {{ side.group }}
            </p>
          </div>
          <ScoreDisplay
            v-if="!sharedFinal"
            :value="side.aggregate"
            :winner="side.winner"
          />
        </div>
      </div>

      <p
        v-if="sharedFinal"
        class="mt-4 border-t border-star/20 pt-3 font-stats text-kicker tracking-kicker text-star uppercase"
      >
        Title shared · the final was not played
      </p>
      <ul v-else-if="legs.length" class="mt-4 space-y-1 border-t border-cyan/15 pt-3">
        <li
          v-for="leg in legs"
          :key="leg.id"
          class="flex items-baseline justify-between gap-3 font-stats text-label text-silver"
        >
          <span class="min-w-0 truncate">
            <span class="text-kicker tracking-kicker uppercase">{{ leg.label }}</span>
            · {{ leg.home }} v {{ leg.away }}
          </span>
          <span class="shrink-0 text-white tabular-nums">{{ leg.homeScore }}–{{ leg.awayScore }}</span>
        </li>
      </ul>
      <p v-if="tie.decidedByTiebreak" class="mt-3 font-stats text-kicker tracking-kicker text-star uppercase">
        Decided by FPL cup tie-break
      </p>
      <p v-if="tie.status === 'provisional'" class="mt-3 font-stats text-kicker tracking-kicker text-provisional uppercase">
        Provisional until FPL confirms the gameweek
      </p>
    </CardContent>
  </Card>
</template>
