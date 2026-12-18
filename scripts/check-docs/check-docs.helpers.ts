export type DocRuleId =
  | 'plan-not-moved'
  | 'plan-not-in-backlog'
  | 'roadmap-still-open'
  | 'plan-untracked'

export type DocFinding = {
  file: string
  ruleId: DocRuleId
  message: string
}

export type PlanRegistry = {
  openPlanFiles: string[]
  completedPlanFiles: string[]
  businessRules: string
}

export type DocAudit = {
  failures: DocFinding[]
  warnings: DocFinding[]
}

const MF_FILE = /^mf-(\d+)-.+\.md$/
const COMPLETED_IN_SECTION_5 = /\*\*MF-(\d+)\*\*\s*✅/g
const MENTIONED_MF = /\bMF-(\d+)\b/g
const ROADMAP_MF = /\*\*MF-(\d+)/g

export function mfIdFromPlanFile(file: string): string | null {
  const base = file.split('/').pop() ?? file
  if (base === 'plano-melhorias-fundacao.md') return null
  const match = MF_FILE.exec(base)
  if (!match) return null
  return String(Number(match[1]))
}

export function extractSection5(markdown: string): string {
  return extractNumberedSection(markdown, 5)
}

export function extractSection6(markdown: string): string {
  return extractNumberedSection(markdown, 6)
}

function extractNumberedSection(markdown: string, number: number): string {
  const start = markdown.search(new RegExp(`^## ${number}\\.`, 'm'))
  if (start < 0) return ''
  const rest = markdown.slice(start)
  const next = rest.slice(1).search(/^## \d+\./m)
  if (next < 0) return rest
  return rest.slice(0, next + 1)
}

export function completedMfIds(section5: string): Set<string> {
  return collectIds(section5, COMPLETED_IN_SECTION_5)
}

export function mentionedMfIds(markdown: string): Set<string> {
  return collectIds(markdown, MENTIONED_MF)
}

export function roadmapMfIds(section6: string): Set<string> {
  return collectIds(section6, ROADMAP_MF)
}

function collectIds(text: string, pattern: RegExp): Set<string> {
  const ids = new Set<string>()
  for (const match of text.matchAll(pattern)) {
    ids.add(String(Number(match[1])))
  }
  return ids
}

export function auditPlanRegistry(registry: PlanRegistry): DocAudit {
  const section5 = extractSection5(registry.businessRules)
  const completed = completedMfIds(section5)
  const mentioned = mentionedMfIds(registry.businessRules)
  const roadmap = roadmapMfIds(extractSection6(registry.businessRules))
  const failures: DocFinding[] = []
  const warnings: DocFinding[] = []

  for (const file of registry.openPlanFiles) {
    const id = mfIdFromPlanFile(file)
    if (!id) continue
    if (completed.has(id)) {
      failures.push({
        file,
        ruleId: 'plan-not-moved',
        message: `MF-${id} is ✅ in §5 and the plan is still in docs/plans/`,
      })
      continue
    }
    if (!mentioned.has(id)) {
      warnings.push({
        file,
        ruleId: 'plan-untracked',
        message: `MF-${id} does not appear in docs/regras-de-negocio.md`,
      })
    }
  }

  for (const file of registry.completedPlanFiles) {
    const id = mfIdFromPlanFile(file)
    if (!id) continue
    if (!completed.has(id)) {
      failures.push({
        file,
        ruleId: 'plan-not-in-backlog',
        message: `MF-${id} is in docs/plans/completed/ and §5 does not show **MF-${id}** ✅`,
      })
    }
    if (roadmap.has(id)) {
      failures.push({
        file,
        ruleId: 'roadmap-still-open',
        message: `MF-${id} is in docs/plans/completed/ and is still listed in the §6 next steps`,
      })
    }
  }

  return { failures, warnings }
}

export function formatDocReport(audit: DocAudit): string {
  const lines: string[] = []
  for (const warning of audit.warnings) {
    lines.push(
      `check:docs warning: [${warning.ruleId}] ${warning.file} — ${warning.message}`,
    )
  }
  if (audit.failures.length === 0) {
    lines.push('check:docs: ok')
    return lines.join('\n')
  }
  lines.push('check:docs failed:')
  for (const failure of audit.failures) {
    lines.push(`- ${failure.file} [${failure.ruleId}] ${failure.message}`)
  }
  return lines.join('\n')
}
