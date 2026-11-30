import type { Stage } from '../types/competition'

/** Stages in the order they are played. */
export const STAGE_ORDER: Stage[] = ['group', 'round-of-16', 'quarter-final', 'semi-final', 'final']

export const STAGE_LABEL: Record<Stage, string> = {
  'group': 'Group stage',
  'round-of-16': 'Round of 16',
  'quarter-final': 'Quarter-final',
  'semi-final': 'Semi-final',
  'final': 'Final',
}
