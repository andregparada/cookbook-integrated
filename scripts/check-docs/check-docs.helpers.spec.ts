import {
  auditPlanRegistry,
  extractSection5,
  formatDocReport,
  mfIdFromPlanFile,
} from './check-docs.helpers'

const rules = `# Regras

## 5. Backlog

| Área | Plano |
| --- | --- |
| Slug | **MF-20** ✅ |
| Busca | **MF-27** ✅ (12.c); **MF-28** ✅ (12.d) |
| Perfil | MF-15 ainda aberto |

## 6. Próximos

**MF-99** ✅ não conta fora da §5.
`

describe('mfIdFromPlanFile', () => {
  it('reads the numeric id and ignores the foundation log', () => {
    expect(mfIdFromPlanFile('docs/plans/mf-20-slug-url-canonica.md')).toBe('20')
    expect(
      mfIdFromPlanFile('docs/plans/completed/plano-melhorias-fundacao.md'),
    ).toBeNull()
  })
})

describe('extractSection5', () => {
  it('stops at the next numbered section', () => {
    const section = extractSection5(rules)
    expect(section).toContain('**MF-20** ✅')
    expect(section).not.toContain('MF-99')
  })
})

describe('auditPlanRegistry', () => {
  it('fails when a completed backlog row still has an open plan', () => {
    const audit = auditPlanRegistry({
      businessRules: rules,
      openPlanFiles: ['docs/plans/mf-20-slug-url-canonica.md'],
      completedPlanFiles: [],
    })
    expect(audit.failures).toEqual([
      expect.objectContaining({
        ruleId: 'plan-not-moved',
        file: 'docs/plans/mf-20-slug-url-canonica.md',
      }),
    ])
    expect(audit.warnings).toEqual([])
  })

  it('fails when a completed plan is absent from the business rules', () => {
    const audit = auditPlanRegistry({
      businessRules: rules,
      openPlanFiles: [],
      completedPlanFiles: ['docs/plans/completed/mf-12-invariantes-de-chef.md'],
    })
    expect(audit.failures.map((finding) => finding.ruleId)).toEqual([
      'plan-not-in-backlog',
    ])
  })

  it('fails when a completed plan is mentioned without the backlog checkmark', () => {
    const audit = auditPlanRegistry({
      businessRules: `${rules}\nMF-12 aparece só no texto.`,
      openPlanFiles: [],
      completedPlanFiles: ['docs/plans/completed/mf-12-invariantes-de-chef.md'],
    })
    expect(audit.failures.map((finding) => finding.ruleId)).toEqual([
      'plan-not-in-backlog',
    ])
  })

  it('fails when a completed plan remains on the roadmap', () => {
    const audit = auditPlanRegistry({
      businessRules: `# Regras

## 5. Backlog

| Slug | **MF-20** ✅ |

## 6. Próximos

| 1 | **MF-20 — slug** | ainda listado |
`,
      openPlanFiles: [],
      completedPlanFiles: ['docs/plans/completed/mf-20-slug-url-canonica.md'],
    })
    expect(audit.failures).toEqual([
      expect.objectContaining({
        ruleId: 'roadmap-still-open',
        file: 'docs/plans/completed/mf-20-slug-url-canonica.md',
      }),
    ])
  })

  it('accepts a completed plan named in section 6 prose without the roadmap mark', () => {
    const audit = auditPlanRegistry({
      businessRules: `# Regras

## 5. Backlog

| Slug | **MF-20** ✅ |

## 6. Próximos

MF-20 já foi entregue.
`,
      openPlanFiles: [],
      completedPlanFiles: ['docs/plans/completed/mf-20-slug-url-canonica.md'],
    })
    expect(audit).toEqual({ failures: [], warnings: [] })
  })

  it('does not treat an open plan on the roadmap as a failure', () => {
    const audit = auditPlanRegistry({
      businessRules: `# Regras

## 5. Backlog

| Perfil | MF-15 ainda aberto |

## 6. Próximos

| 1 | **MF-15 — perfil** | aberto |
`,
      openPlanFiles: ['docs/plans/mf-15-perfil-publico.md'],
      completedPlanFiles: [],
    })
    expect(audit).toEqual({ failures: [], warnings: [] })
  })

  it('warns without failing when an open plan has no MF in the business rules', () => {
    const audit = auditPlanRegistry({
      businessRules: rules,
      openPlanFiles: ['docs/plans/mf-40-utensilio.md'],
      completedPlanFiles: ['docs/plans/completed/plano-melhorias-fundacao.md'],
    })
    expect(audit.failures).toEqual([])
    expect(audit.warnings).toEqual([
      expect.objectContaining({ ruleId: 'plan-untracked' }),
    ])
    expect(formatDocReport(audit)).toContain('check:docs warning:')
    expect(formatDocReport(audit)).toContain('check:docs: ok')
  })

  it('accepts an open plan that the backlog already names', () => {
    const audit = auditPlanRegistry({
      businessRules: rules,
      openPlanFiles: ['docs/plans/mf-15-perfil-publico.md'],
      completedPlanFiles: ['docs/plans/completed/mf-28-filtro.md'],
    })
    expect(audit).toEqual({ failures: [], warnings: [] })
  })
})
