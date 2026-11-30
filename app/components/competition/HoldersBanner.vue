<script setup lang="ts">
import { ArrowRight, Trophy } from '@lucide/vue'
import { titleHolders } from '../../../data/honours'

/**
 * Congratulates the winners of the last tournament and links to its archive.
 * Confetti fires the first time a browser sees a given set of champions, then never again.
 */
const holders = titleHolders()
const latest = holders[0]
const shared = holders.some((holder) => holder.shared)
const names = holders.map((holder) => holder.name).join(' & ')

const celebrate = ref(false)

onMounted(() => {
  if (!latest) return
  const key = `ucl:celebrated:${latest.slug}`
  try {
    if (localStorage.getItem(key)) return
    localStorage.setItem(key, '1')
  }
  catch {
    // Private browsing can block storage; skip the confetti rather than fire on every visit.
    return
  }
  celebrate.value = true
})
</script>

<template>
  <NuxtLink
    v-if="latest"
    :to="`/archive/${latest.slug}`"
    class="flex items-center gap-3 rounded-md border border-star/30 bg-linear-to-r from-star/15 to-navy-800/80 px-4 py-3 shadow-card transition hover:brightness-110 focus-visible:outline-2"
  >
    <Trophy class="size-7 shrink-0 text-star" aria-hidden="true" />
    <div class="min-w-0 flex-1">
      <p class="font-stats text-kicker tracking-kicker text-star uppercase">
        {{ latest.title }} {{ shared ? 'joint champions' : 'champion' }}
      </p>
      <p class="font-display text-base tracking-wide text-white uppercase sm:text-lg">
        {{ names }}
      </p>
    </div>
    <span class="hidden shrink-0 items-center gap-1.5 font-stats text-kicker tracking-kicker text-silver uppercase sm:inline-flex">
      Look back
      <ArrowRight class="size-3.5" aria-hidden="true" />
    </span>
    <ArrowRight class="size-4 shrink-0 text-silver sm:hidden" aria-hidden="true" />
    <ClientOnly>
      <ConfettiBurst v-if="celebrate" />
    </ClientOnly>
  </NuxtLink>
</template>
