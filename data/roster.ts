import type { CompetitionPlayer } from '../lib/types/competition'

/**
 * The managers in the current tournament, before any draw.
 *
 * - id: internal competition ID. It belongs to a person for good: a returning manager keeps
 *   theirs from one tournament to the next, and the ID of a manager who leaves is never reused.
 *   Retired so far: 1, 15, 21, 23, 25.
 * - name: display name
 * - fplId: official FPL manager / team ID (0 means "not linked yet", so no scores are fetched)
 *
 * Groups come from the draw in data/draw.json, not from this file.
 */
export const roster: Array<Omit<CompetitionPlayer, 'group'>> = [
  { id: 2, name: "Marcus O'Byrne", fplId: 1188468 },
  { id: 3, name: 'Samuel Adejokun', fplId: 144956 },
  { id: 4, name: 'Steve Joslin', fplId: 1312346 },
  { id: 5, name: 'Ryan Kelman', fplId: 651337 },
  { id: 6, name: 'Aaron Leaver', fplId: 4946618 },
  { id: 7, name: 'Seun Solaja', fplId: 1347929 },
  { id: 8, name: 'Sam Hilton-Banks', fplId: 1126782 },
  { id: 9, name: 'Adrian Johnson', fplId: 1068551 },
  { id: 10, name: 'Gbenga Sonuga', fplId: 328296 },
  { id: 11, name: 'Simon Thomas', fplId: 66841 },
  { id: 12, name: 'Matt Syrett', fplId: 388304 },
  { id: 13, name: 'Samuel Jobbins', fplId: 1472950 },
  { id: 14, name: 'Jack Wellon', fplId: 142150 },
  { id: 16, name: 'Christian Smith-Rose', fplId: 12878 },
  { id: 17, name: 'Leon Johnson', fplId: 2754371 },
  { id: 18, name: 'Ryan Upward', fplId: 2722562 },
  { id: 19, name: 'Lee Devonshire', fplId: 559784 },
  { id: 20, name: 'Leon Antoine', fplId: 2634981 },
  { id: 22, name: 'Rak Chauda', fplId: 608091 },
  { id: 24, name: 'Dan Huxley', fplId: 1267335 },
  { id: 26, name: 'Josh Williams', fplId: 278195 },
  { id: 27, name: 'Richard Carr', fplId: 1987263 },
  { id: 28, name: 'Sam Woodcock', fplId: 86054 },
  { id: 29, name: 'Justin Maynard', fplId: 4191804 },
  { id: 30, name: 'Luke Mcmanus', fplId: 505660 },
  { id: 31, name: 'Lee Hicks', fplId: 2412253 },
  { id: 32, name: 'Gbenga Ladega', fplId: 2737591 },
  { id: 33, name: 'Clayton De Netto', fplId: 302675 },
  { id: 34, name: 'Darren Lee', fplId: 2635725 },
  { id: 35, name: 'Kiefer Ollivierre', fplId: 273418 },
  { id: 36, name: 'Matt Smith', fplId: 470815 },
  { id: 37, name: 'Brad Wadkins', fplId: 3748163 },
]
