// dsh-doc-defrag — a skill-only DSH bundle.
//
// The product is the skill folder `skills/doc-defrag/` (SKILL.md, references/,
// scripts/). This Host half registers it as a skill *provider* (the same shape
// DSH's own bundled skills use on 0.3), so the agent can load it with the
// `skill` tool and run the scripts straight from the registered directory.

import { readFileSync } from 'node:fs'
import { dirname, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const SKILL_NAME = 'doc-defrag'
const PROVIDER = 'dsh-doc-defrag'
const SKILL_DIR = join(dirname(fileURLToPath(import.meta.url)), 'skills', SKILL_NAME)
const LOCATOR = join(SKILL_DIR, 'SKILL.md')

export const name = 'doc-defrag'

// Hard dependency: the optional `ctx.get('skills')` lookup can be undefined
// while the row is re-applied (seen on DSH 0.3.0-rc.2), which silently loses
// the skill. Declaring the inject makes the framework defer apply instead.
export const inject = ['skills']

function readSkill() {
  const raw = readFileSync(LOCATOR, 'utf8')
  const frontmatter = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/u.exec(raw)
  const description = /^description:\s*(.+)$/mu.exec(frontmatter?.[1] ?? '')?.[1]?.trim()
  if (!description) throw new Error(`${PROVIDER}: ${LOCATOR} has no description`)
  return { description, content: raw.slice(frontmatter[0].length).trim() }
}

export function apply(ctx) {
  const skills = ctx.skills
  if (skills === undefined) {
    throw new Error('doc-defrag: the skills service is unavailable; cannot register the skill')
  }

  const { description } = readSkill()
  const item = {
    name: SKILL_NAME,
    description,
    invocation: { modelInvocable: true, userInvocable: true },
    provider: PROVIDER,
    source: 'bundled',
    rank: 550,
    resourceBase: { kind: 'directory', path: SKILL_DIR.split(sep).join('/') },
    locator: LOCATOR,
  }

  ctx.effect(
    () =>
      skills.registerProvider(() => ({
        name: PROVIDER,
        list: () => Promise.resolve([item]),
        async get(candidate) {
          return { ...candidate, ...readSkill() }
        },
      })),
    'doc-defrag skill provider',
  )
}
