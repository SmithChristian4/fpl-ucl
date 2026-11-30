import type { KnockoutFile } from '../lib/engine/knockout-draw'
import { knockoutTieSlots } from '../lib/engine/knockout-draw'
import drawn from './knockout.json'

/**
 * Knockout draws live in data/knockout.json. Each round is drawn once, by `npm run weekly`
 * (or `npm run draw:knockout`), when the round before it is complete, and then committed.
 * Runtime code must never call Math.random() to fill these.
 */
const file = drawn as KnockoutFile

export const knockoutFixtures = file.fixtures

/** Every tie in bracket order; rounds not drawn yet have no managers. */
export const knockoutTies = knockoutTieSlots(file.ties)
