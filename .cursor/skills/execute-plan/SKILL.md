---
name: execute-plan
description: >-
  Executes one slice of a versioned Cookbook MF plan, or closes the plan, in
  this chat: backend-engineer, gate, pr-reviewer, commit after the user
  accepts the message, then stop. A later chat continues from the plan and
  the commits. Use when the user attaches a plan under docs/plans/ or asks
  to implement it (implementa o plano, implementa o @docs/plans/). Do not
  use to draft the plan (write-mf-plan), for a single use case with no plan
  file (create-use-case), or for one GET /recipes filter with no plan file
  (add-search-filter).
---

# Execute plan

One chat implements one slice, or closes the plan. Do not start the next slice here. Do not write a handoff file. The next chat reads the plan and the commits.

1. **Validate the plan.** It lives in `docs/plans/mf-XX-*.md` and matches the `write-mf-plan` template: `## Fatias`, and each slice has **Comportamento**, **Regra**, **Dados**, **Prova**, **Receita** (`create-use-case`, `create-controller-e2e`, or `add-search-filter`), and **Passos**. If it still has only `## Passos`, or a slice is only specs, docs, or "verificar", stop and ask for `/write-mf-plan`. If the plan contains `BLOCKED:`, stop and ask the user to decide that rule.

2. **Pick the work.** Read **Estado** on each slice. `feita` is done. A missing **Estado**, or `pendente`, is not done. Do not infer that from the code. If every slice is `feita` and the plan is still under `docs/plans/`, run **Close** and skip the rest. Otherwise take the first slice that is not `feita`. Read its **Prova** against `.cursor/rules/test-pyramid.mdc`. Stop and ask for `/write-mf-plan` to rewrite **Prova** — do not implement, do not finish uncommitted code, and do not fold the assert into the happy path — when that **Prova** asks e2e for any of: a use-case `Either` branch or named domain invariant (ownership, dedup, catalog survival, omit-preserves, publishability, draft visibility); a second HTTP route as setup or assertion (`POST` then `GET /recipes/:id`; publish/delete as follow-up of create); a catalog filter's domain effect (`items: []`, sort order, `coveragePercent` / `missingIngredients` identity, "a outra receita some"). Pipe 400, guard 401, and mapper status-only 404/400 stay allowed. **Prova** is not a waiver of the pyramid. If that slice already has uncommitted code and **Prova** is clean, finish it.

3. **One slice.** Send that slice to a Task `backend-engineer` with `model: inherit`. The prompt carries the plan path, that slice only, and lines from the previous slice's commit message that the code does not show. The implementer does not review itself and does not commit. It returns the decisions the code will not show.

4. **Gate, then review.** From the repo root: `pnpm exec eslint "{src,test,scripts}/**/*.ts"` (no `--fix`), `pnpm typecheck`, `pnpm build`, `pnpm test`, and `pnpm test:e2e` when the slice touched `src/infra/http`, `src/infra/auth`, `src/infra/database`, or `prisma/`. Then a Task `pr-reviewer` (`model: composer-2.5`, readonly) running **pr-review** on this slice's diff. Send findings back to `backend-engineer`. An `e2e-scope` finding is not waived because **Prova** asked for that assertion: slim the e2e to the pyramid (rewrite **Prova** in the same slice if it still names the domain assert). Repeat until the report is `Pronto para commit: sim` or the user waives a finding.

5. **Commit the slice, then stop.** In the plan, set that slice's **Estado** to `feita` before the commit, adding the line when it is missing. Propose the message. The subject is the why. The body is a few lines for decisions the code does not show. Commit only after the user accepts it. The plan mark goes in that commit. Then stop. Tell the user to open a new chat and repeat the same request: the next slice that is not `feita`, or **Close** when every slice is `feita`.

6. **Close.** This is its own chat, after the last slice is committed. Update `docs/regras-de-negocio.md` before the MF is done: §5 shows `**MF-XX** ✅`, and §6 no longer lists that MF under **Ainda falta**. Run the plan's **Ao concluir** as well (Sugestão title, vocabulary, any other doc it names), then `git mv` the plan to `docs/plans/completed/`. A slice commit does not replace this close. Then `pnpm check:docs`. `plan-not-in-backlog` fails when a file in `completed/` has no `**MF-XX** ✅` in §5. `roadmap-still-open` fails when §6 still lists that MF. `plan-not-moved` fails when §5 already shows ✅ and the file is still under `docs/plans/`. Then **pr-review** with `--base <commit before slice 1>` on the whole MF. Find that commit from `git log`. Do not mark the plan done until that report is `Pronto para commit: sim` or the user waives the findings. `check:docs` staying green while the plan is still open does not mean the business rules were updated.
