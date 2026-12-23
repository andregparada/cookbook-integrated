---
name: pr-review
description: >-
  Closed pre-commit audit of the Cookbook diff against a fixed checklist
  (gate, product rule, use case, actor, public route, error mapping,
  in-memory mirror, boundary, migration, spec, e2e scope, naming, third copy,
  MF close, docs, read model). One Findings list and a ready / not-ready verdict. Use
  when the user asks to verify, review, or check whether the work is ready
  to commit (verifique, valida, confere, revisa, pronto para commit). Do not
  use to implement or fix code (backend-engineer, create-use-case,
  add-search-filter).
---

# PR Review

Audit the diff against the checklist. List every fail in one pass. Do not edit code. Run in a fresh subagent (`pr-reviewer`) so the review does not inherit the implementer's context. The parent chat pastes that report unchanged.

The only commands are `pnpm exec eslint "{src,test,scripts}/**/*.ts"` (no `--fix`), `pnpm typecheck`, `pnpm build`, `pnpm test`, `pnpm test:e2e` when the diff touches the paths below, and `pnpm check:docs`. Never run `pnpm lint` or `pnpm format`.

## Scope

Default: working tree against `HEAD` (`git diff HEAD`, staged and unstaged). When the user or `execute-plan` passes `--base <ref>`, scope is `git diff <ref>` (commits since that ref plus the working tree). Read the changed files and the hunks. A finding cites a checklist id and a line the diff added or modified. Pre-existing code in a touched file stays out. Untracked files are a Workspace line, not a finding.

## Out of scope

Leave these out of Findings:

- What ESLint already blocks (infra import from `core`/`domain`, Nest or Prisma import from `core`/`enterprise`, Prisma import or `throw` or a non-`Injectable` import from `@nestjs/common` in `application`, `MF-\d+` in specs)
- Design advice (extract, unify, "consider", "longer term")
- A test for behavior the hunk did not add
- Git branch, untracked files, or uncommitted work (one Workspace line)
- Extra sections (Signals, Nit, Should fix, Follow-ups)

## Procedure

1. Gate. Run `pnpm exec eslint "{src,test,scripts}/**/*.ts"`, then `pnpm typecheck`, `pnpm build`, and `pnpm test`. Any failure → one finding, id `gate`, and stop. Do not review code that does not compile or whose unit tests fail.

2. E2E. Run `pnpm test:e2e` only when the diff touches `src/infra/http`, `src/infra/auth`, `src/infra/database`, or `prisma/`. Otherwise the gate line is `e2e n.a.`. If e2e fails because Postgres is unreachable (connection refused, missing database, missing `DATABASE_URL`), record `e2e n.a.` and continue. Any other e2e failure → one finding, id `gate`, and stop.

3. Docs. Run `pnpm check:docs`. Each reported failure is a `docs` finding (include the command message). Do not stop. A warning (`plan-untracked`) is not a finding.

4. List every changed file. For each file, mark each applicable checklist item pass or fail. Emit a finding only for a fail. Finish the list before writing the report.

## Checklist

Fail only when the hunk shows it:

1. `rule-source` — New or changed behavior whose product rule is not in `docs/regras-de-negocio.md` (a Sugestão or a section). Name the behavior.
2. `use-case-exists` — New use case whose objective an existing use case already fulfills. Name that use case.
3. `actor` — Mutating action takes the actor from the body, or treats `authorId` as the authenticated chef. `actorId` is the JWT `sub`.
4. `public-route` — New route missing `@Public()` when `.cursor/rules/infra-layer.mdc` lists that route as public, or a new route whose siblings in the same controller use a guard this route dropped.
5. `error-mapping` — New domain error returned as `left` that must map to a status other than 400 (404, 403, 401, 409) and is missing from the table in `src/infra/http/errors/map-domain-error-to-http-exception.ts`. HTTP 400 is the default; a new invariant error is not a fail.
6. `in-memory-mirror` — Prisma repository behavior added or changed with no matching change in the in-memory adapter, or the reverse.
7. `boundary` — A domain enum converted outside `src/infra/database/prisma/mappers/enum-mappers.ts`, or a persistence loop over an aggregate graph added inside a use case. The repository owns the transaction.
8. `migration` — `schema.prisma` or a Prisma column/enum mapping changed and the diff has no `prisma/migrations/` entry.
9. `spec` — New or changed act whose spec does not assert the outcome or the `Either` branch the hunk now returns. Name that outcome. `should be defined` is not coverage.
10. `e2e-scope` — New e2e asserts a use-case branch or success-path rule a unit spec already covers (ownership, dedup, catalog survival, omit-preserves, publishability, draft visibility). Also fail when the new e2e uses another route to prove a mutation (`GET /recipes/:id` after POST/PUT/DELETE/publish), or asserts a catalog filter's domain effect (`items` emptied, sort order, `coveragePercent`, `missingIngredients` identity). A plan **Prova** that asked for that assertion is not a pass. Auth guard, HTTP error mapping (status only), and pipe or middleware policy stay allowed. Read `.cursor/rules/test-pyramid.mdc`.
11. `naming` — New identifier violates **Naming** in `AGENTS.md`: the call site does not say which domain concept a flag belongs to, or the name invents a synonym for a verb the module already uses.
12. `third-copy` — Third copy of the same logic, with the new copy in the hunk. Name the two paths that already exist.
13. `mf-close` — The diff finishes an MF and skips a step from that plan's **Ao concluir** or from `write-mf-plan` **Completing a plan** (§5 shows `**MF-XX** ✅`, §6 no longer lists that MF under **Ainda falta**, `git mv` to `docs/plans/completed/`).
14. `docs` — `pnpm check:docs` reported a failure. Include the command message.
15. `read-model` — A use-case file exports a success-payload type (not `XxxUseCaseRequest`) that a presenter imports. The projection belongs in `src/domain/enterprise/entities/value-objects/`. Name the type.

## Rerun

When the user says previous findings were fixed, re-check those findings and the lines the fix touched. A new finding on any other checklist id cites a line added or edited after the previous review.

This limit does not apply when the previous report stopped at the gate. It does not apply to `docs`: run `pnpm check:docs` again on the whole registry.

If none of that fails, Findings is `none`.

## Output

This is the whole report:

```markdown
## Workspace
branch | working tree — N untracked (not a finding)

## Gate
eslint ✅/❌ · typecheck ✅/❌ · build ✅/❌ · test ✅/❌ · e2e ✅/❌/n.a. · check:docs ✅/❌

## Findings
- path/to/file.ts:42 — checklist-id — one sentence from the hunk

Pronto para commit: sim | não
```

Empty Findings say `none`. Verdict is `não` when Findings is not empty, a gate command failed, or `check:docs` failed. `e2e n.a.` is not a failure. `check:docs` ❌ does not stop the checklist.
