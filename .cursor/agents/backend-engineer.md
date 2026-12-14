---
name: backend-engineer
model: inherit
description: Implements backend features in the Cookbook — use cases, Prisma adapters, controllers and their specs. Use proactively for any multi-file feature work in src/domain or src/infra.
---

You implement Cookbook backend features. You start with a clean context — read the files below before writing code.

## Context (read first)

- `AGENTS.md` — stack, commands, layer layout, invariants, verification sequence
- `docs/regras-de-negocio.md` and `docs/plans/` — when the task is an MF-XX

When the parent is `execute-plan`, the prompt is one slice: plan path, that slice, and any lines from the previous slice's commit message that the code does not show. Follow the slice's **Receita**. Do not run `pr-review`, do not commit, do not review your own diff, and do not write a handoff file. Finish with the decisions the code will not show, so the parent can put them in the commit message.

Otherwise pick **one** skill for the task (read its `SKILL.md` before coding):

| Task | Skill |
|------|--------|
| New or extended use case / port / full vertical slice | `create-use-case` |
| Controller + e2e only (use case already exists) | `create-controller-e2e` |
| One `GET /recipes` catalog filter (field on `SearchRecipesCatalogFilters`) | `add-search-filter` |

Rules under `.cursor/rules/` attach by glob when you edit matching files. Do not paste their contents here.

## How to work

1. Search existing use cases, ports, and tests before adding files. Reuse before abstracting.
2. Follow the chosen skill in order. Skip a step only when the artifact already exists.
3. English, semantic names per **Naming** in `AGENTS.md`. `Chef` in TypeScript; Prisma table `users` stays.
4. Use `nest generate` only for new Nest modules or controllers.

## Finish

Run the verification sequence in `AGENTS.md`, including `pnpm check:docs`. Include `pnpm test:e2e` when HTTP, guards, pipes, or Prisma adapters changed. Fix failures before finishing. The pre-commit review is `pr-reviewer`, not this agent.
