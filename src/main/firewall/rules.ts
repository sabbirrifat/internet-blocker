// Naming of the firewall rules Internet Blocker creates. Pure, so it is unit-tested.
import { createHash } from 'node:crypto'

export type Direction = 'out' | 'in'

export interface RuleSpec {
  name: string
  description: string
  direction: Direction
  program?: string
  packageSid?: string
}

const DESCRIPTION_PREFIX = 'Managed by Internet Blocker. entry='

export function shortHash(value: string): string {
  return createHash('sha1').update(value).digest('hex').slice(0, 8)
}

function cleanName(name: string): string {
  return name.replace(/[|\r\n\t]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)
}

/** Readable in wf.msc, unique per entry/direction/index: `Internet Blocker: Discord [out 1] {a1b2c3d4}`. */
export function ruleName(displayName: string, entryId: string, direction: Direction, index: number): string {
  return `Internet Blocker: ${cleanName(displayName)} [${direction} ${index}] {${shortHash(entryId)}}`
}

export function ruleDescription(entryId: string): string {
  return `${DESCRIPTION_PREFIX}${entryId}`
}

/** Reads the entry id back out of a rule description, or null for rules we did not create. */
export function entryIdFromDescription(description: string | null | undefined): string | null {
  if (!description || !description.startsWith(DESCRIPTION_PREFIX)) return null
  const id = description.slice(DESCRIPTION_PREFIX.length).trim()
  return id.length > 0 ? id : null
}

/** One outbound and one inbound block rule per program, plus a pair for the Store package if any. */
export function buildRules(entryId: string, displayName: string, programs: string[], packageSid?: string): RuleSpec[] {
  const rules: RuleSpec[] = []
  const description = ruleDescription(entryId)
  let index = 1
  if (packageSid) {
    for (const direction of ['out', 'in'] as const)
      rules.push({ name: ruleName(displayName, entryId, direction, index), description, direction, packageSid })
    index++
  }
  for (const program of programs) {
    for (const direction of ['out', 'in'] as const)
      rules.push({ name: ruleName(displayName, entryId, direction, index), description, direction, program })
    index++
  }
  return rules
}
