import { readdirSync, readFileSync } from 'node:fs'
import * as path from 'node:path'

import { auditPlanRegistry, formatDocReport } from './check-docs.helpers'

const MF_PLAN = /^mf-\d+-.+\.md$/

function listMfPlans(directory: string, prefix: string): string[] {
  let names: string[]
  try {
    names = readdirSync(directory)
  } catch {
    return []
  }
  return names
    .filter((name) => MF_PLAN.test(name))
    .sort()
    .map((name) => path.posix.join(prefix, name))
}

function main(): void {
  const root = process.cwd()
  const businessRules = readFileSync(
    path.join(root, 'docs/regras-de-negocio.md'),
    'utf8',
  )
  const audit = auditPlanRegistry({
    businessRules,
    openPlanFiles: listMfPlans(path.join(root, 'docs/plans'), 'docs/plans'),
    completedPlanFiles: listMfPlans(
      path.join(root, 'docs/plans/completed'),
      'docs/plans/completed',
    ),
  })
  console.log(formatDocReport(audit))
  if (audit.failures.length > 0) {
    process.exit(1)
  }
}

main()
