---
name: write-mf-plan
description: >-
  Writes a Cookbook MF-XX implementation plan in docs/plans/ using the repo
  template, including the convention of moving finished plans to completed/.
  Use when drafting, updating, or completing an MF-XX plan (escreve o plano,
  plano MF, novo MF).
disable-model-invocation: true
---

# Write an MF-XX plan

Plans live in `docs/plans/mf-XX-kebab-title.md`. Number from `docs/regras-de-negocio.md` §6 and existing files — do not reuse a completed ID. Write the body in Portuguese, same tone as a recent plan (short bullets, explicit **Não inclui**).

`docs/plans/completed/plano-melhorias-fundacao.md` is a historical log. Do not edit it. Its “Ao concluir” is superseded by the steps below. Completed plans may still use `## Passos`; do not rewrite them. New plans use `## Fatias`.

Plano com mais de uma fatia executa pela skill `execute-plan`.

## Before writing

0. Search use cases, controllers, and `SearchRecipesCatalogFilters` for a use case, route, or filter that already does the job. If one exists, name it and stop.
1. Every behavior cites a Sugestão or a section of `docs/regras-de-negocio.md`. If it is not there, write `BLOCKED: decidir <X>` under **Problema** and stop. Do not invent the rule. Do not fill **Fatias**.
2. List the decisions that the rule, the precedent, and the code leave open: actor and scope, empty or invalid input, composition with existing filters, error-to-status mapping. If none are open, write the file. Otherwise ask them in one AskQuestion form and write the file only after the answers. A product answer becomes a numbered rule under the Sugestão's **Regras de Negócio Formalizadas** in `docs/regras-de-negocio.md`, and the slice's **Regra** cites it. A technical answer goes into the plan.

## Anti-patterns

- No slice that is only specs, only docs, or only "verificar". The spec proves the behavior in the same slice.
- No slice whose **Receita** is outside `create-use-case`, `create-controller-e2e`, and `add-search-filter`.
- No step that lists the fields a query returns without naming the read model. Write "Sucesso devolve `ChefPublicProfile` (VO novo em `value-objects/`)" or the existing VO it reuses (`RecipeCatalogCard`), per `create-use-case` §2.

## File template

````markdown
# Plano: MF-XX — <título>

## Contexto

- Item: `docs/regras-de-negocio.md` → <Sugestão ou seção>; roadmap §6 → MF-XX
- Padrões: `.cursor/skills/create-use-case/SKILL.md`; HTTP: `.cursor/skills/create-controller-e2e/SKILL.md`; filtro de `GET /recipes`: `.cursor/skills/add-search-filter/SKILL.md`
- Precedente: <MF-YY e o padrão a reusar>

## Problema

<por que o código atual não atende a regra>

## Escopo

**Inclui**

- …

**Não inclui**

- …

## Fatias

### Fatia 1 — <comportamento visível>

- **Estado:** pendente
- **Comportamento:** <o que o usuário ou o chamador passa a conseguir>
- **Regra:** `docs/regras-de-negocio.md` → <Sugestão ou seção>
- **Dados:** <migration, config ou "sem mudança de schema">
- **Prova:** <unit da regra; e2e só do wiring, se houver HTTP>
- **Receita:** `create-use-case` | `create-controller-e2e` | `add-search-filter`
- **Passos:**
  1. …

## Arquivos principais

- …

## Testes

- Unit: regras de negócio / branches `Either` no use case
- E2E: happy path do controller (wiring). Sem duplicar branches de use case

## Verificação (obrigatória antes de concluir)

pnpm lint && pnpm typecheck && pnpm build && pnpm test && pnpm check:docs
# + pnpm test:e2e quando controller/pipe/guard/Prisma mudou (requer Postgres)

## Critério de pronto

- …
- lint / typecheck / build / unit / e2e / check:docs verdes

## Ao concluir

1. Atualizar `docs/regras-de-negocio.md`: a linha da §5 mostra `**MF-XX** ✅` e a §6 deixa de listar este MF em **Ainda falta**.
2. Mover este plano para `docs/plans/completed/` (`git mv`).
````

Tone reference (historical `## Passos`, not the template to copy): `docs/plans/completed/mf-35-filtro-autor.md`.

## Completing a plan

After the MF is implemented and verification is green:

1. Update `docs/regras-de-negocio.md`: the §5 row shows `**MF-XX** ✅`, and §6 no longer lists that MF under **Ainda falta**. Follow the plan's **Ao concluir** for the Sugestão title, the vocabulary table, and any other doc it names.
2. `git mv docs/plans/mf-XX-….md docs/plans/completed/`
3. Do not rewrite the moved file as a living doc, and do not edit `docs/plans/completed/plano-melhorias-fundacao.md`.
4. `pnpm check:docs`:
   - `plan-not-moved` — §5 already shows `**MF-XX** ✅` and the file is still under `docs/plans/`
   - `plan-not-in-backlog` — the file is in `docs/plans/completed/` and §5 does not show `**MF-XX** ✅`
   - `roadmap-still-open` — the file is in `docs/plans/completed/` and §6 still lists `**MF-XX`
