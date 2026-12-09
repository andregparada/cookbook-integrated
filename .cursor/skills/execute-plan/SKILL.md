---
name: execute-plan
description: >-
  Executes a versioned Cookbook MF plan as vertical slices: one
  backend-engineer task per slice, gate and pr-reviewer per slice, commit
  after the user accepts the message, then close the plan. Use when the user
  attaches a plan under docs/plans/ or asks to implement it (implementa o
  plano, implementa o @docs/plans/). Do not use to draft the plan
  (write-mf-plan), for a single use case with no plan file (create-use-case),
  or for one GET /recipes filter with no plan file (add-search-filter).
---

# Execute plan

The parent holds the plan and the handoffs. Do not put the handoff in a file.

1. **Validate the plan.** It lives in `docs/plans/mf-XX-*.md` and matches the `write-mf-plan` template: `## Fatias`, and each slice has **Comportamento**, **Regra**, **Dados**, **Prova**, **Receita** (`create-use-case`, `create-controller-e2e`, or `add-search-filter`), and **Passos**. If it still has only `## Passos`, or a slice is only specs, docs, or "verificar", stop and ask for `/write-mf-plan`. If the plan contains `BLOCKED:`, stop and ask the user to decide that rule.

2. **One slice at a time.** Send the slice to a Task `backend-engineer` with `model: inherit`. The prompt carries the plan path, that slice only, and the previous slice's handoff (decisions, open questions, files). The implementer does not review itself and does not commit.

3. **Gate, then review.** From the repo root: `pnpm exec eslint "{src,test,scripts}/**/*.ts"` (no `--fix`), `pnpm typecheck`, `pnpm build`, `pnpm test`, and `pnpm test:e2e` when the slice touched `src/infra/http`, `src/infra/auth`, `src/infra/database`, or `prisma/`. Then a Task `pr-reviewer` (`model: composer-2.5`, readonly) running **pr-review** on this slice's diff. Send findings back to `backend-engineer`. Repeat until the report is `Pronto para commit: sim` or the user waives a finding.

4. **Commit the slice.** Propose the message. Commit only after the user accepts it. Record the handoff in the chat for the next slice.

5. **Close.** After the last slice, the parent runs **Completing a plan** from `write-mf-plan` and the plan's own **Ao concluir** (§5, §6, `git mv` to `docs/plans/completed/`). Then `pnpm check:docs`. Then **pr-review** with `--base <commit before slice 1>` on the whole MF. Do not mark the plan done until that report is `Pronto para commit: sim` or the user waives the findings.
