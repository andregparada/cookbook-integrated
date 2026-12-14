# Cookbook — agent context

## Stack

NestJS 11, Prisma, PostgreSQL, Vitest, Zod, JWT, pnpm.

**Language:** identifiers, file names, and code comments in **English**; product/business docs in **Portuguese**; user-facing copy in presenters/i18n may be pt-BR.

**Naming:** a call site should read clearly without opening the implementation. Name the domain concept an enum value or flag belongs to (`omitAuthorUserNameInMineScope`, not `...WhenMine`), and reuse verbs already in the module (`omit`, `resolve`, `find`) instead of synonyms (`strip`). Add a word only when it removes ambiguity; name the intent, not the steps. Short names are fine for private helpers whose signature already tells the story.

## Commands

From `package.json` (run from repo root):

```bash
pnpm start:dev     # API watch (port 3333)
pnpm lint          # ESLint with --fix — modifies files in place
pnpm format        # same as lint (ESLint --fix; not Prettier in isolation)
pnpm typecheck     # tsc --noEmit
pnpm build         # nest build
pnpm test          # unit (vitest)
pnpm test:e2e      # e2e (requires Postgres)
pnpm check:docs    # plan registry vs docs/regras-de-negocio.md
pnpm prisma migrate dev
```

**Warnings:** `pnpm lint` and `pnpm format` both run `eslint --fix` and edit files — expect working-tree changes. Formatting lives in the ESLint `prettier/prettier` rule (`@rocketseat/eslint-config/node`); there is no `.prettierrc`, so `prettier --write` would reformat to the wrong style.

**Verification:** On agent stop, the project hook runs ESLint (no `--fix`) and `vitest related` on edited `.ts` files only — fast feedback, not the full gate. It also runs `pnpm check:docs` when an edit is under `docs/plans/` or is `docs/regras-de-negocio.md`. Before finishing a change, run the full gate once: `pnpm lint && pnpm typecheck && pnpm build && pnpm test && pnpm check:docs` (+ `pnpm test:e2e` when HTTP, guards, pipes, or Prisma adapters changed).

**Before commit:** `pr-review` in the `pr-reviewer` subagent (working tree against `HEAD`, optional `--base <ref>`).

**Multi-slice MF:** `execute-plan` — one slice in this chat, then stop. The next chat reads **Estado** on the plan and takes the first slice that is not `feita`. The close is its own chat, when every slice is `feita`.

## Layout

```
src/core/        # Entity, Either, errors, domain events
src/domain/      # enterprise entities, use cases, repository ports
src/infra/       # Nest modules, Prisma, JWT, HTTP controllers
```

`core` and `enterprise` do not depend on Nest or the database; the `application` layer accepts only `@Injectable()` for Nest DI composition — entities and ports stay pure. Infra connects domain rules to the chosen technologies.

## Invariants

- **`@Injectable` on use cases:** classes in `domain/application/use-cases` use `@Injectable()` for Nest DI — intentional (MF-07), aligned with nest-clean. Unit tests instantiate with `new` + in-memory repositories, no Nest container. Revisit only if runtime moves outside Nest (CLI/workers) or `domain` becomes a publishable package — then pure classes + `useFactory` in infra.
- **Ports and adapters:** `Chef`, `ChefsRepository`, `PrismaChefsRepository` (nest-clean style: `Student` + `PrismaStudentsRepository`); bind ports in `DatabaseModule` via `useClass`.
- **Persistence:** Prisma model `User` / table `users` for identity and auth; mapper translates to `Chef`.
- **Errors:** use `Either` for expected failure paths in use cases.
- **Product rules:** behavior comes from `docs/regras-de-negocio.md`. If the rule is not there, stop and ask — do not invent it.

## References

- Foundation (completed): [docs/plans/completed/plano-melhorias-fundacao.md](docs/plans/completed/plano-melhorias-fundacao.md)
- Business rules: [docs/regras-de-negocio.md](docs/regras-de-negocio.md)
- MF-XX backlog: [docs/plans/](docs/plans/)
