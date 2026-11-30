<script setup lang="ts">
import { Star } from '@lucide/vue'
import { titlesFor } from '../../../data/honours'

/** One gold star per tournament this manager has won. Renders nothing for everyone else. */
const props = defineProps<{
  playerId: number
}>()

const titles = computed(() => titlesFor(props.playerId))
const label = computed(() =>
  titles.value.map((title) => `${title.title} ${title.shared ? 'co-champion' : 'champion'}`).join(', '),
)
</script>

<template>
  <span
    v-if="titles.length"
    class="inline-flex shrink-0 items-center gap-0.5 align-[-0.1em] text-star"
    role="img"
    :aria-label="label"
    :title="label"
  >
    <Star
      v-for="title in titles"
      :key="title.slug"
      class="size-[0.85em] fill-current"
    />
  </span>
</template>
