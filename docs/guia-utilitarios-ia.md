# Guia dos utilitários de IA — Cookbook

Documento para **humano**. Responde duas perguntas diferentes:

- **Como eu uso a IA** numa tarefa real (§1) — implementar uma regra, planejar refatoração, analisar arquitetura.
- **Como e quando eu crio** um utilitário novo (§2 a §5) — rule, skill, subagent, hook.

O agente não precisa ler este arquivo: a superfície dele é `AGENTS.md` e `.cursor/`.

Um arquivo só, de propósito. A parte útil é a **comparação entre primitivos**; fragmentar em `guia-rules.md` / `guia-skills.md` destruiria exatamente isso, e reproduziria em `docs/` o problema que a reorganização do `.cursor/` corrigiu.

Token e progressive disclosure valem para o que o agente carrega. Guia de humano não paga aluguel de contexto.

---

## 1. Como usar a IA — receitas

### 1.0 Escolha o modo antes do prompt

O modo decide o que a IA **pode** fazer. Errar o modo é o erro mais caro: análise em Agent mode vira refatoração não pedida.

| Quero | Modo | O que acontece |
|-------|------|----------------|
| Entender, decidir, comparar abordagens | **Plan** (Shift+Tab no input) | Pesquisa o código, faz perguntas, produz plano revisável. Não edita. |
| Executar algo já decidido | **Agent** | Edita, roda comandos, delega a subagents, dispara hooks. |
| Uma pergunta pontual sobre o código | **Ask** | Leitura, sem edição. |
| Bug com comportamento inesperado | **Debug** | Investigação com evidência de runtime. |

Plano de Plan mode é salvo no seu diretório home por padrão. “Save to workspace” move para o repo — só faça isso se o plano merece virar registro versionado.

**Dois tipos de plano no Cookbook, não confunda:**

| | Plano MF-XX | Plano de sessão |
|---|---|---|
| Onde | `docs/plans/mf-XX-*.md` (versionado) | Home do Cursor (`~/.cursor/plans/`), descartável |
| Assunto | Regra de **negócio** / produto | Refatoração técnica, reorganização, migração |
| Como criar | `/write-mf-plan` | Plan mode |
| Fim de vida | `git mv` para `docs/plans/completed/` | Some quando a execução termina |

### 1.1 Implementar uma regra de negócio nova

Exemplo real: MF-14, filtro `difficultyLevel` (item 12.g das regras de negócio).

**Passo 1 — a regra existe?** Abra `docs/regras-de-negocio.md`. Se a regra ainda não foi decidida ali, **não peça código**: você vai receber uma invenção plausível. Decida o produto primeiro — §3 e §4 **daquele** documento, não deste guia.

**Passo 2 — existe plano?** Procure em `docs/plans/`. Se não, gere:

```
/write-mf-plan MF-14 — filtro difficultyLevel (item 12.g). Precedente: MF-28 (ingredients[]).
```

`write-mf-plan` é manual (`disable-model-invocation: true`), então precisa do `/`. Antes de gravar, a skill lista o que a regra, o precedente e o código deixam em aberto e pergunta tudo num formulário só. Resposta de produto vira regra numerada na Sugestão, em `docs/regras-de-negocio.md`; resposta técnica entra no plano. Por isso o MF não passa pelo Plan mode: lá as respostas de produto ficariam num plano descartável no home, e executar pelo botão do Plan mode pula o `execute-plan`.

Revise o plano antes de implementar — corrigir escopo em Markdown é mais rápido que reverter código.

**Passo 3 — implementar.** Agent mode, prompt curto, apontando o plano:

```
implementa o @docs/plans/mf-14-filtro-difficulty-level.md
```

Essa frase dispara `execute-plan` neste chat para uma fatia: valida o template, manda essa fatia a um `backend-engineer` novo, roda o gate e o `pr-reviewer`, e propõe o commit — você aprova a mensagem. Antes do commit, o plano marca essa fatia com **Estado:** `feita`. O corpo do commit leva, em poucas linhas, a decisão que o código não mostra. O chat para aí. A fatia seguinte é um chat novo, com a mesma frase: ele lê o **Estado** e pega a primeira fatia que não está `feita`. Não cole convenções no prompt. Elas já chegam: `AGENTS.md` está sempre no contexto, a **Receita** da fatia escolhe `create-use-case`, `create-controller-e2e` ou `add-search-filter`, e `domain-layer` / `infra-layer` / `test-pyramid` anexam por glob quando ele abre os arquivos. Repetir cria uma segunda fonte que vai divergir.

**Passo 4 — revisar com outro agente.** O `pr-reviewer` é `readonly`, roda a skill `pr-review` (gate sem `--fix`, checklist, veredito) e cola o relatório:

```
verifica o que foi implementado
```

Quem escreveu o código tem viés de confirmação. Não pergunte “está tudo verde?” para o implementador — ele já disse que sim. O veredito que importa é `Pronto para commit: sim`.

**Passo 5 — fechar.** Chat novo, depois do commit da última fatia. A mesma frase dispara o `execute-plan`, que vê toda fatia com **Estado:** `feita` e faz o *Completing a plan* do `write-mf-plan`: atualizar `docs/regras-de-negocio.md` §5 e §6, e mover o plano:

```bash
git mv docs/plans/mf-14-*.md docs/plans/completed/
```

`pnpm check:docs` falha se a §5 já mostra `**MF-XX** ✅` e o arquivo ainda está em `docs/plans/` (`plan-not-moved`), se o plano foi para `completed/` sem `**MF-XX** ✅` na §5 (`plan-not-in-backlog`), ou se a §6 ainda lista esse MF (`roadmap-still-open`). O hook de `stop` roda esse check quando o turno editou `docs/plans/` ou `docs/regras-de-negocio.md`.

### 1.2 Planejar uma refatoração

Refatoração não é regra de negócio, então **não** é MF-XX nem vai para `docs/regras-de-negocio.md`. Use Plan mode.

Exemplo real: os filtros de busca estão crescendo em três lugares ao mesmo tempo — `search-recipes-params.ts`, o `where` do `prisma-recipes-repository.ts` e o espelho in-memory. Com os 7 filtros restantes do MF-14, isso dobra.

Prompt de Plan mode que funciona:

```
Quero um plano de refatoração para a composição de filtros da busca.

Objetivo: adicionar um filtro novo deve tocar um lugar, não três
(params VO, where do Prisma, in-memory).

Antes de propor: diagnostique com evidência (arquivo:linha) como está hoje
em search-recipes-params.ts, prisma-recipes-repository.ts e o in-memory.

Restrições: domínio não importa de infra; os filtros restantes do MF-14
(12.e a 12.l) entram depois; não quebrar os specs de MF-27 e MF-28.

Quero: etapas ordenadas, "pronto quando" por etapa, e o que fica fora de escopo.
```

O que faz um plano ser bom:

1. **Objetivo e restrição, não solução.** Se você já escreveu a solução no prompt, não precisava do plano.
2. **Diagnóstico com evidência antes da proposta.** `arquivo:linha`. Plano sem diagnóstico é chute formatado.
3. **“Pronto quando” por etapa.** Critério verificável, não “refatorado”.
4. **Fora de escopo explícito.** É o que impede a refatoração de virar reescrita.
5. **Ordem.** Diga o que é inseparável (ex.: mover um fato exige apagar a origem no mesmo commit).

Se a execução sair diferente do combinado, reverta e refine o **plano** — sai mais limpo e mais rápido que corrigir por prompts em cima de código torto.

Se o plano merece virar registro do repo (decisão que alguém vai questionar em seis meses), use “Save to workspace” e coloque em `docs/plans/`. Foi o caso da reorganização do `.cursor/` que produziu este guia.

### 1.3 Fazer uma análise arquitetural

Regra número um: **modo read-only** (Plan ou Ask). Em Agent mode, o pedido “analisa as camadas” termina com arquivos editados.

Regra número dois: pergunta auditável. “O código está bom?” não é analisável — devolve elogios. Ancore num invariante que existe:

| Pergunta | Ancorada em |
|----------|-------------|
| Algum arquivo de `src/domain` importa de `src/infra`? | Invariante do `AGENTS.md` / `domain-layer.mdc` |
| Quais ports têm método que só o Prisma usa? | Interface segregation (`domain-layer.mdc`) |
| Quais use cases têm branch de `Either` sem cobertura no spec? | `test-pyramid.mdc` |
| Todo grafo de agregado é persistido em transação no repositório? | `infra-layer.mdc` |
| O que a §5 das regras de negócio marca ✅ está de fato no código? | `docs/regras-de-negocio.md` |

Prompt:

```
Análise, sem editar nada.

Pergunta: algum arquivo em src/domain importa de src/infra, direta ou
indiretamente?

Para cada achado: arquivo:linha, o invariante violado (cite AGENTS.md ou a
rule de camada) e o custo de corrigir. Se não houver achado, diga isso —
não invente melhorias.
```

Três coisas ajudam:

- **Peça evidência, não opinião.** `arquivo:linha` + a regra violada. Sem isso você não consegue conferir e a análise vale zero.
- **Deixe a coleta para o subagent `explore`** (embutido no Cursor). Ele varre em contexto isolado e devolve só o resultado — o seu chat não enche de listagem de busca.
- **Autorize o “nada a relatar”.** Sem essa cláusula, o modelo preenche o vazio.

E decida antes onde a saída mora, senão a análise evapora:

| A análise produziu | Vai para |
|--------------------|----------|
| Regra que vale para sempre | Invariante no `AGENTS.md` ou rule de camada (§2) |
| Lista de correções | Plano de refatoração (§1.2) |
| Só entendimento | Nada. O transcript basta. |
| Diagnóstico que alguém vai contestar | `docs/` — como este guia |

### 1.4 Investigar um teste vermelho

Rode o `pr-reviewer` primeiro: você quer a saída real do gate, não a interpretação de quem escreveu o código. Sem Postgres o e2e entra como `e2e n.a.` — não saia consertando código por causa de banco desligado. Falha de asserção no e2e para o relatório no finding `gate`.

Depois disso, Debug mode com o erro colado. Um erro por vez; “conserta os 4 testes” costuma virar quatro remendos.

### 1.5 Revisar o que a IA escreveu

Duas perguntas distintas, dois utilitários:

| Pergunta | Use |
|----------|-----|
| “Está verde e pronto para commit?” (gate + checklist) | `pr-reviewer` / skill `pr-review` |
| “Tem bug ou regressão?” | `/review-bugbot` (embutido) |
| “Tem risco de segurança?” | `/review-security` (embutido) |

O `stop` hook roda ESLint (sem `--fix`) e `vitest related` nos `.ts` que o agente editou no turno, e `pnpm check:docs` quando o turno mexeu em `docs/plans/` ou em `docs/regras-de-negocio.md` — feedback rápido, não o gate completo. O gate (`lint`, `typecheck`, `build`, `test`, `check:docs`, e2e quando cabe) continua no `AGENTS.md` e no `pr-reviewer`. Lint verde no hook não diz nada sobre a regra de produto estar certa: isso é `rule-source` no checklist.

### 1.6 Anti-receitas

- **Colar o `AGENTS.md` (ou convenções) no prompt.** Já está no contexto. A cópia diverge e vira segunda fonte da verdade.
- **Pedir implementação e verificação no mesmo turno ao mesmo agente.** Ele valida a própria narrativa.
- **“Implementa o MF-14 inteiro”** — 7 filtros num turno. MF-27 e MF-28 foram um filtro por plano, por isso deram certo. Fatie.
- **Análise arquitetural em Agent mode.** Vira refatoração não pedida.
- **Citar a skill no prompt sempre** (“usa a skill create-use-case”). Se você precisa citar, a `description` está ruim. Conserte a description (§4), não o prompt.
- **Confiar no ✅ do backlog sem `check:docs`.** `plan-not-moved`, `plan-not-in-backlog` e `roadmap-still-open` existem porque o registro já atrasou em relação ao código.
- **Pedir código para regra que não existe nas regras de negócio.** Você recebe uma invenção coerente, que é o pior tipo de erro.

---

## 2. Qual primitivo usar

Daqui em diante o assunto é **criar** utilitário, não usar.

Um primitivo por natureza de instrução. Se a mesma frase cabe em dois itens abaixo, ela está mal formulada — quebre em duas.

```mermaid
flowchart TD
  Start[Nova instrucao para a IA] --> Q1{Precisa ser<br/>garantida?}
  Q1 -->|Sim| Hook["hook em .cursor/hooks.json"]
  Q1 -->|Nao| Q2{Sao passos<br/>ou uma restricao?}
  Q2 -->|Passos| Q3{Voce dispara<br/>ou a IA decide?}
  Q3 -->|IA decide| Skill["skill com description"]
  Q3 -->|Voce dispara| SkillManual["skill com<br/>disable-model-invocation"]
  Q2 -->|Restricao| Q4{Vale sempre ou<br/>so em certos arquivos?}
  Q4 -->|Sempre| Agents["AGENTS.md"]
  Q4 -->|Certos arquivos| Rule["rule .mdc com globs"]
  Start --> Q5{Trabalho longo ou<br/>verificacao independente?}
  Q5 -->|Sim| Subagent["subagent em .cursor/agents"]
```

| Precisa de… | Primitivo | Por quê |
|-------------|-----------|---------|
| Fato estável em **todo** turno (stack, comandos, layout, invariantes) | `AGENTS.md` | Sempre no contexto; sem frontmatter; lido também por outras ferramentas |
| Restrição só quando certos arquivos estão em jogo | Rule `.mdc` com `globs` | Anexa automaticamente; some quando o glob não casa |
| Sequência de passos que a IA deve seguir sozinha | Skill (sem `disable-model-invocation`) | O agente lê a `description` e abre o `SKILL.md` |
| Sequência que **você** dispara (`/nome`) | Skill com `disable-model-invocation: true` | Não compete com o catálogo automático |
| Trabalho longo, paralelo, ou checagem cética em contexto limpo | Subagent em `.cursor/agents/` | Janela isolada; o pai só vê o relatório |
| Comportamento que o modelo **não pode** ignorar | Hook | Script no evento; não gasta raciocínio |

Regra dura do Cookbook: **nada com `alwaysApply: true` além do `AGENTS.md`.** Rule always-on compete com o `AGENTS.md`, duplica e vence o resumo lossy — foi o que aconteceu com `cookbook-engineering.mdc`.

---

## 3. Os primitivos, um a um

### 3.1 `AGENTS.md`

Arquivo Markdown na raiz, **sem frontmatter**. O Cursor (e Codex, Copilot, Gemini CLI, etc.) injeta no começo do contexto do agente. Nested `AGENTS.md` em subpastas combinam com o da raiz; o Cookbook tem só o da raiz.

**O que dispara:** todo turno de Agent no repositório. Não depende de arquivo aberto nem de `@`.

**O que entra:** fatos que valem em qualquer edição — stack, comandos reais do `package.json`, layout das camadas, invariantes de arquitetura, ponteiros para docs canônicos.

**O que não entra:** pirâmide de testes, tabela de factories, checklist de PR, SOLID comentado, `DifficultyLevel`, rotas públicas. Isso vive em rule com glob ou em skill.

Convenções de código **não** ficam no `README.md`. O README aponta para o `AGENTS.md`; o agente não é instruído a abrir o README.

### 3.2 Rules (`.cursor/rules/*.mdc`)

Só extensão `.mdc`. Um `.md` nesta pasta é ignorado em silêncio — não tem frontmatter (`description`, `globs`, `alwaysApply`).

Frontmatter (os três campos definem o modo):

```yaml
---
description: >-
  Uma linha no formato "faz X. Use when Y".
globs: "src/domain/**"
alwaysApply: false
---
```

| `alwaysApply` | `description` | `globs` | Comportamento |
|---------------|---------------|---------|---------------|
| `true` | — | — | Sempre no contexto. **Proibido neste repo.** |
| `false` | — | preenchido | Anexa quando um arquivo que casa está em contexto |
| `false` | preenchida | omitido | O agente decide pela description (“Apply Intelligently”) |
| `false` | omitida | omitido | Só com `@nome` no chat |

O Cookbook usa só o segundo modo: `alwaysApply: false` + `globs`. A `description` existe para o picker e para o agente saber o que é a rule, mas o disparo é o glob.

**O que dispara:** arquivo em contexto cujo caminho casa com `globs`. Abrir um controller anexa `infra-layer`; abrir um `.spec.ts` anexa `test-pyramid`; abrir um `.env` não anexa nada.

Globs múltiplos: vírgula, como na doc do Cursor (`**/*.spec.ts, **/*.e2e-spec.ts`).

Corpo curto, restritivo, com exemplos concretos. Apontar para arquivo canônico em vez de colar código.

### 3.3 Skills (`.cursor/skills/<name>/SKILL.md`)

Pasta cujo nome **é** o `name` do frontmatter, contendo `SKILL.md`. O Cookbook usa só `.cursor/skills/` (o Cursor também descobre `.agents/skills/`, `~/.cursor/skills/`, e pastas Claude/Codex).

Frontmatter:

```yaml
---
name: create-use-case          # idêntico ao nome da pasta
description: >-
  Faz X. Use when Y (e gatilhos em PT se o time pede em PT).
disable-model-invocation: true # omitir para auto-invocação
---
```

| Campo | Obrigatório | Papel |
|-------|-------------|--------|
| `name` | sim | Identificador; minúsculas, números, hífens; **igual à pasta** |
| `description` | sim | Catálogo: o agente decide relevância por ela (máx. 1024 chars) |
| `disable-model-invocation` | não | `true` = só com `/nome` ou `@`; o agente não puxa sozinho |
| `paths` | não | Escopo por glob (o Cookbook não usa) |

**O que dispara (auto):** a `description` entra no catálogo de skills em todo turno. Se o pedido casa, o agente lê o `SKILL.md`. Gatilhos em português (`cria o use case`, `teste e2e`) estão nas descriptions de propósito.

**O que dispara (manual):** `/create-use-case`, `@create-use-case`, ou Custom Mode.

O corpo é **passos**, não princípios. Referências longas (tabelas) ficam em `references/` e o `SKILL.md` linka — o agente só abre quando o passo pede. Esse é o progressive disclosure que justifica fragmentar conteúdo **do agente**.

### 3.4 Subagents (`.cursor/agents/*.md`)

Markdown com frontmatter. Cada um vira um tipo no Task tool. Começa com **contexto limpo**: não vê o histórico do pai; o prompt da delegação precisa apontar para `AGENTS.md` e skills.

Frontmatter:

```yaml
---
name: backend-engineer
description: Implements X. Use proactively when Y.
model: inherit          # ou um id concreto, ex. composer-2.5
readonly: true          # omitir (false) se puder editar
---
```

| Campo | Padrão | Papel |
|-------|--------|--------|
| `name` | nome do arquivo | Identificador; minúsculas e hífens |
| `description` | — | O pai lê isto para decidir delegar |
| `model` | `inherit` | Mesmo modelo do pai, ou pin (ex. `composer-2.5`) |
| `readonly` | `false` | Sem editar arquivos nem shell que escreve |

**O que dispara:** o agente pai vê as descriptions e pode lançar sozinho (`Use proactively…`). Você também pode pedir explicitamente.

O Cursor já traz `Explore`, `Bash` e `Browser` embutidos. Não recrie: um subagent seu deve carregar conhecimento do Cookbook que eles não têm.

Não cole comandos nem rules no corpo — aponte. Subagent que duplica o `AGENTS.md` apodrece na hora em que um dos dois muda.

### 3.5 Hooks (`.cursor/hooks.json` + `.cursor/hooks/*.sh`)

Único primitivo **determinístico**. O modelo não escolhe se roda, e não gasta raciocínio decidindo.

Project hooks executam a partir da **raiz do repo**. Por isso o comando é `.cursor/hooks/track-edit.sh`, não `./hooks/track-edit.sh` (esse caminho é de hook de usuário em `~/.cursor/`).

Fail-open por padrão: exit ≠ 0 e ≠ 2 registra falha e **segue**. Exit 2 bloqueia (equivalente a `permission: "deny"`). A intenção nos hooks atuais é qualidade, não segurança — para bloquear leitura de arquivo sensível existe `failClosed: true` no `beforeReadFile`.

Cada script lê JSON no stdin e pode escrever JSON no stdout. Eventos usados aqui: `afterFileEdit` (recebe `file_path`) e `stop` (recebe `status` e `loop_count`, devolve `followup_message`).

---

## 4. Como escrever uma `description` que funciona

A `description` é o mecanismo inteiro de auto-invocação (skills, subagents, e rules “Apply Intelligently”). Sem ela boa, o arquivo existe e ninguém abre.

Formato fixo neste repo: **faz X. Use when Y.**

1. Terceira pessoa (a description vai no system prompt). Não use “I can…” / “You can…”.
2. O **quê** (capacidade concreta) e o **quando** (cenários e palavras que o usuário realmente digitaria).
3. Inclua gatilhos em português se o time pede em português (`cria o use case`, `verifique`, `plano MF`).
4. Seja específico o bastante para não competir com outra skill. “Helps with tests” não distingue `create-controller-e2e` de `test-pyramid`.

Bom (skill real):

```yaml
description: >-
  Creates a Cookbook application use case end-to-end: repository port, Either
  use case, in-memory and Prisma adapters, unit spec, HTTP controller and e2e.
  Use when adding or extending a use case, application action, or repository
  port, or when the user asks to create a use case (cria o use case, novo caso
  de uso) such as archive, publish, delete, or similar.
```

Ruim: `Cookbook engineering guidelines.` — o agente lê isso, acha que já sabe, e nunca abre o arquivo.

O mesmo formato vale para `description` de rule e de subagent. Em subagent, “Use proactively when…” é o sinal de delegação.

---

## 5. Quando criar um utilitário novo

### 5.1 Os três testes

Antes de criar qualquer arquivo, três perguntas. Se a resposta for não nas três, **escreva um prompt melhor** em vez de um utilitário.

1. **Repetição.** Você já pediu isso três vezes? Duas ainda é prompt. Três é padrão.
2. **Esquecimento.** A IA erra o mesmo ponto quando você não lembra? Isso é falta de rule ou de linha no `AGENTS.md`.
3. **Natureza.** Passos → skill. Restrição → rule (ou `AGENTS.md` se vale sempre). Garantia → hook. Contexto isolado ou verificação independente → subagent.

E o custo, que é o critério que as pessoas esquecem:

| Primitivo | Custo de contexto |
|-----------|-------------------|
| Hook | zero token — é script |
| Rule com `globs` | só quando um arquivo casa |
| Skill | a `description` é paga em **todo** turno; o corpo só quando aberta |
| Subagent | a `description` é paga em todo turno; o corpo roda em janela separada |
| `AGENTS.md` | tudo, sempre |

Empatou entre dois primitivos? Escolha o mais barato. O `afterFileEdit` **não** reescreve arquivo (só registra path para o `stop`); formatação continua sendo `pnpm lint` / `pnpm format` no gate final.

### 5.2 Candidatos reais no Cookbook

Itens já implementados saíram desta lista (`add-search-filter`, `prisma-schema.mdc`, hooks de banco destrutivo e leitura de `.env`, `check:docs`, `pr-review`, `execute-plan`). O que ainda vale considerar:

**Skill — `add-prisma-migration`**. Toda mudança de schema repete: editar `prisma/schema.prisma`, `pnpm prisma migrate dev` com nome descritivo, atualizar mapper e `enum-mappers.ts`, atualizar factory. Precedentes: `add_recipe_deleted_at`, `add_measurement_unit_enum`, `add_recipe_ingredient_position_and_note`. A rule `prisma-schema.mdc` cobre convenções; a skill cobre o passo a passo.

**Resolvido — `complete-mf` e `backlog-auditor`.** O atraso do registro (plano com `**MF-XX** ✅` na §5 ainda em `docs/plans/`, plano em `completed/` sem `**MF-XX** ✅` na §5, ou plano em `completed/` que a §6 ainda lista) é `pnpm check:docs` (`plan-not-moved`, `plan-not-in-backlog`, `roadmap-still-open`; `plan-untracked` só avisa). O item `mf-close` do `pr-review` cobre os passos de *Ao concluir*. O fechamento de um MF com várias fatias fica no `execute-plan`, que chama *Completing a plan* do `write-mf-plan`. Não criar skill nem subagent para o mesmo fato.

**Rejeitado — `eslint --fix` ou `prisma format` no `afterFileEdit`**. Reescrever o arquivo enquanto o agente ainda edita dessincroniza o buffer com o disco (mesmo problema que o ventus-api corrigiu com `track-edit.sh`). Formatar schema: `pnpm prisma format` manualmente ou na skill de migration; formatação TS: gate `pnpm lint`.

### 5.3 Quando **não** criar

Casos concretos que parecem merecer utilitário e não merecem:

| Situação | Por que não | O certo |
|----------|-------------|---------|
| “Nomes de código em inglês” | Uma linha, vale sempre | Linha no `AGENTS.md` (já está) |
| “Rode os testes no fim” | Instrução em Markdown não garante o gate completo | `stop` roda só eslint + vitest related nos edits; gate completo no `AGENTS.md` + `pr-reviewer` |
| Skill que reexplica a pirâmide de testes | Duplica `test-pyramid.mdc` e compete com ela | Referenciar a rule |
| Subagent “test-runner” | O `pr-reviewer` já faz o gate; duas descriptions concorrendo por turno | Usar o `pr-reviewer` |
| Skill “escreve commit message” | Um passo, sem contexto isolado | Prompt, ou linha no `AGENTS.md` |
| Rule de estilo (aspas, ponto e vírgula) | ESLint + `prettier/prettier` já garantem | Configurar o linter |
| “Use async/await em vez de callback” | O modelo já sabe | Nada |
| Tarefa que você fez uma vez | Utilitário custa manutenção e contexto para sempre | Prompt |
| `pnpm test` (suite inteira) no `stop` hook | Latência em todo turno | `vitest related` no `stop`; suite completa no `pr-reviewer` |

Um utilitário que ninguém dispara é pior que a ausência dele: paga contexto e mente sobre o estado do repo.

### 5.5 Avaliado no ventus e rejeitado

O harness do ventus foi a referência. Estes itens ficaram de fora:

| Item | Por quê |
|------|---------|
| `check:boot` | Os specs e2e já sobem o `AppModule`. |
| `check:pr` e jscpd | Dependência nova, e o próprio ventus não imprime essa saída no relatório. |
| `reuse-guardian`, `reuse-audit`, `docs/reuse.md` | O repo é pequeno; o item `third-copy` do `pr-review` cobre a terceira cópia. |
| Lista de radicais em português | Não há identificadores em português no código. |
| Rules `alwaysApply` e `CLAUDE.md` | O ventus usa isso por causa do Claude Code. Aqui a superfície always-on continua só o `AGENTS.md`. |
| Reescrever a mensagem do commit `1b75997` | Exigiria rebase. |

### 5.4 Como criar, na prática

O Cursor tem skills embutidas que geram o esqueleto com o frontmatter certo: `/create-rule`, `/create-skill`, `/create-hook`, `/create-subagent`. Use — errar `alwaysApply` ou o nome da pasta é o erro mais comum.

```
/create-skill uma skill add-search-filter para ligar um filtro já declarado em
SearchRecipesCatalogFilters: where no Prisma, filtragem espelhada no in-memory,
query param Zod no controller, spec unit e e2e. Precedentes: MF-27 e MF-28.
```

Depois, sempre:

1. Classifique no fluxograma da §2. Se “passos e restrição”, são dois artefatos.
2. Confirme que o fato **não** existe em outro arquivo. Se existe, referencie; não copie.
3. Frontmatter no modo certo (`alwaysApply: false` + globs para rule; `name` = pasta para skill).
4. `description` no formato “faz X. Use when Y”, com gatilhos PT se fizer sentido.
5. Corpo: restrição + exemplo (rule) ou passos ordenados (skill). Sem aula de SOLID.
6. Tabelas e catálogos em `references/`, linkados no `SKILL.md`.
7. Subagent: contexto limpo — liste no corpo o que ler (`AGENTS.md`, skills). Não cole comandos.
8. Hook: caminho a partir da raiz, JSON no stdin, fail-open consciente, `chmod +x`.
9. **Teste o disparo** (§7): peça no jargão que você usaria de verdade, sem citar o utilitário. Se não disparou, a `description` ou o glob estão errados — não o modelo.
10. Atualize o **inventário** deste guia (§8). É o único lugar que lista o que existe. Não anuncie o utilitário no `AGENTS.md`: o agente já o descobre pela pasta.

---

## 6. Armadilhas

- **`.md` em `.cursor/rules/`** — ignorado. Só `.mdc`.
- **`name` da skill ≠ pasta** — a skill quebra ou não é descoberta. `create-use-case/SKILL.md` com `name: create-use-case`.
- **cwd de hook de projeto** — raiz do repo. User hooks (`~/.cursor/hooks.json`) rodam a partir de `~/.cursor/`. Copiar um exemplo da doc com `./hooks/track-edit.sh` neste repo não acha o script.
- **Glob que não cobre o arquivo** — `infra-layer.mdc` usa `src/infra/**`; schema Prisma usa `prisma-schema.mdc` com `prisma/**`.
- **Prettier isolado** — não existe `.prettierrc`. As opções (`singleQuote: true`, `semi: false`) vivem na regra `prettier/prettier` do `@rocketseat/eslint-config/node`. `prettier --write` reformata no default e quebra o lint. Formatar TS: `pnpm format` / `pnpm lint` no gate (os dois scripts são o mesmo comando). O hook `afterFileEdit` não roda `--fix` — evita drift de buffer.
- **`pnpm lint` e `pnpm format` modificam arquivos.** O `pr-reviewer` **não** pode rodá-los: usa `pnpm exec eslint "{src,test,scripts}/**/*.ts"` sem `--fix`.
- **Rule always-on que resume uma skill** — o agente lê o resumo e nunca abre a skill. Foi a falha de `cookbook-engineering.mdc` + `cookbook-engineering/SKILL.md`.
- **Colar tabela em três arquivos** — apodrece. Um fato, um arquivo; o resto referencia (`@caminho` ou link relativo). A tabela de factories mora só em `create-use-case/references/factories.md`.
- **Instrução sem enforcement** — “rode lint e typecheck” em Markdown é pedido, não garantia. O `stop` hook garante eslint (sem fix) + vitest related nos arquivos editados, e `check:docs` quando o turno mexe no registro de planos; typecheck e suite completa ficam no gate do `AGENTS.md` e no `pr-reviewer`.
- **Conteúdo de agente no README** — o agente não abre o README por orientação (nenhum arquivo de `.cursor/` manda lê-lo). Convenção no README é convenção invisível.
- **Planos em `docs/plans/completed/`** ainda citam `.cursor/skills/cookbook-engineering/SKILL.md` e a rule monolítica. São log histórico; não atualize para “consertar” o passado. O template vigente está na skill `write-mf-plan`.
- **Registro atrasado em relação ao código** — `pnpm check:docs` falha em `plan-not-moved`, `plan-not-in-backlog` e `roadmap-still-open`. `plan-untracked` só avisa.

---

## 7. Como auditar pelo anel de contexto

O que o agente vê, do centro (sempre pago) para a borda (só quando puxado):

```
sempre pago
  AGENTS.md
  descriptions das 5 skills (write-mf-plan fica de fora: disable-model-invocation)
  descriptions dos 2 subagents
anexa por glob (quando o arquivo casa)
  domain-layer / infra-layer / test-pyramid / prisma-schema
puxa sob demanda
  SKILL.md da skill escolhida
  references/ linkadas por essa skill
  corpo do subagent (só na janela dele)
nunca, a menos que alguém abra
  este guia, README, planos MF, regras de negócio
  (regras de negócio entram se a tarefa é MF-XX — a skill/subagent aponta)
```

**Custo fixo por turno:** `AGENTS.md` + 5 descriptions de skill (`add-search-filter`, `create-use-case`, `create-controller-e2e`, `execute-plan`, `pr-review`) + 2 de subagent (`backend-engineer`, `pr-reviewer`). `write-mf-plan` é manual. Não há rule `alwaysApply: true`.

Checklist de auditoria:

1. `rg -l . .cursor/rules --glob '*.md'` — tem que ser vazio (só `.mdc`).
2. Abrir um `.spec.ts` no Agent e conferir em Customize → Rules se `test-pyramid` anexou; abrir um `.env` e confirmar que nenhuma rule de camada anexou.
3. Pedir “cria o use case de arquivar receita” sem citar a skill — deve carregar `create-use-case`. Pedir “liga o filtro difficultyLevel na busca” — deve carregar `add-search-filter`.
4. Pedir “implementa o @docs/plans/…” — deve abrir `execute-plan`, que delega a fatia ainda não commitada ao `backend-engineer` e para depois do commit.
5. `write-mf-plan` **não** deve entrar sozinha (tem `disable-model-invocation`). Dispare com `/write-mf-plan`.
6. Pedir “verifica o que foi implementado” sem citar o utilitário — deve abrir o `pr-reviewer`.
7. Introduzir um erro de lint de propósito num `.ts` editado e tentar encerrar o turno — o `stop` hook devolve `followup_message` com eslint ou vitest related (até `loop_limit: 3`). Marcar um MF como ✅ na §5 sem `git mv` deve devolver `check:docs`.
8. Um fato, um arquivo: `rg 'makePublishRecipeUseCaseRequest'` deve achar a definição da factory e a tabela em `factories.md`, não uma cópia numa rule.

Se o custo fixo crescer de novo, alguma description ficou longa demais ou uma rule voltou para `alwaysApply: true`.

---

## 8. Inventário do Cookbook

Estado no repositório após o harness pós-ventus (`check:docs`, `pr-review`, `execute-plan`, fatias no `write-mf-plan`).

```
AGENTS.md
docs/guia-utilitarios-ia.md          ← este arquivo (humano)
scripts/check-docs/                  ← pnpm check:docs
.cursor/
  rules/
    domain-layer.mdc
    infra-layer.mdc
    prisma-schema.mdc
    test-pyramid.mdc
  skills/
    add-search-filter/SKILL.md
    create-use-case/
      SKILL.md
      references/factories.md
      references/error-catalog.md
    create-controller-e2e/SKILL.md
    write-mf-plan/SKILL.md           ← manual
    execute-plan/SKILL.md
    pr-review/SKILL.md
  agents/
    backend-engineer.md
    pr-reviewer.md
  hooks/
    track-edit.sh
    verify-stop.sh
    deny-destructive-db.sh
    deny-env-read.sh
  hooks.json
```

Não existem mais `.cursor/rules/cookbook-engineering.mdc`, `.cursor/skills/cookbook-engineering/` nem `.cursor/agents/verifier.md`.

### 8.1 `AGENTS.md` (raiz)

Sempre on. Absorveu o que era invariante da rule monolítica e as convenções de camada que estavam no README:

- Stack: NestJS 11, Prisma, PostgreSQL, Vitest, Zod, JWT, pnpm
- **Language:** código em inglês; docs de negócio em português; copy de UI pode ser pt-BR
- Comandos do `package.json`, com alerta de que `pnpm lint` **e** `pnpm format` rodam `eslint --fix` e editam arquivos. Formatação mora na regra ESLint `prettier/prettier`; não há `.prettierrc`
- **Dois momentos de verificação:** hook `stop` = eslint (sem fix) + vitest related nos `.ts` editados (incluindo `scripts/*.ts`); `check:docs` quando o turno editou `docs/plans/` ou `docs/regras-de-negocio.md`. **Gate completo** antes de terminar: `pnpm lint && pnpm typecheck && pnpm build && pnpm test && pnpm check:docs` (+ `pnpm test:e2e` quando HTTP, guards, pipes ou adapters Prisma mudaram)
- **Antes do commit:** `pr-review` no subagent `pr-reviewer` (working tree contra `HEAD`, `--base` opcional)
- **MF com várias fatias:** `execute-plan`
- Layout `src/core` → `src/domain` → `src/infra`
- Invariantes: `core`/`enterprise` sem Nest nem banco; `application` aceita só `@Injectable()`; `@Injectable()` em use case é MF-07 (reavaliar se o runtime sair do Nest); ports `Chef` / `ChefsRepository` / `PrismaChefsRepository` com `useClass` no `DatabaseModule`; Prisma `User` / `users` mapeado para `Chef`; `Either` no fluxo de erro esperado; regra de produto vem de `docs/regras-de-negocio.md` — se não estiver lá, parar e perguntar
- Ponteiros: `docs/plans/completed/plano-melhorias-fundacao.md`, `docs/regras-de-negocio.md`, `docs/plans/`

O plano original descrevia `pnpm format` como quebrado. A etapa 5 reapontou o script para o mesmo `eslint --fix` do lint; o `AGENTS.md` documenta os dois como equivalentes.

### 8.2 Rules

Todas `alwaysApply: false`.

| Arquivo | `globs` | Por quê |
|---------|---------|---------|
| `domain-layer.mdc` | `src/domain/**` | Domínio não importa `infra`; `Either`; um use case = uma ação; `actorId` vs `authorId`; `@Injectable` só no use case (MF-07). |
| `infra-layer.mdc` | `src/infra/**` | Controller só HTTP; transação no repositório; Zod + presenters; `sub` do JWT nunca no body; rotas `@Public()` vs JWT; `DifficultyLevel` em `enum-mappers.ts`. |
| `prisma-schema.mdc` | `prisma/**` | `User`/`users` → `Chef`; enums na fronteira; `migrate dev` com nome descritivo; `prisma format`. |
| `test-pyramid.mdc` | `**/*.spec.ts, **/*.e2e-spec.ts` | Unit testa regra/`Either`; e2e testa happy path da rota. Três exceções para e2e negativo: guard, mapeamento HTTP de erro (pós MF-06), middleware/pipe fora do use case. |

### 8.3 Skills

| Skill | Auto? | Por quê |
|-------|-------|---------|
| `add-search-filter` | sim | Liga um filtro já em `SearchRecipesCatalogFilters`: Prisma `where`, in-memory, Zod em `GET /recipes`, specs. Um filtro por tarefa. |
| `create-use-case` | sim | Caminho ordenado: port → use case `Either` → in-memory → spec (`new UseCase`, sem Nest) → Prisma → `DatabaseModule` → HTTP/e2e (delega à outra skill) → verificação. Canonical: `delete-recipe`. |
| `create-controller-e2e` | sim | `Test.createTestingModule`, JWT via `ChefFactory`, fixture com Prisma factories (nunca `POST` em outra rota), `makeXxxHttpBody`, assert de status **e** linha no banco. |
| `write-mf-plan` | **não** (`disable-model-invocation: true`) | Template dos planos MF-XX em **Fatias** (Comportamento, Regra, Dados, Prova, Receita, Passos) e a convenção `git mv` para `completed/`. Passo 0 procura use case/rota/filtro existente; regra ausente vira `BLOCKED`; detalhe em aberto vira pergunta, num formulário só, antes de gravar. Você dispara com `/write-mf-plan`. |
| `execute-plan` | sim | Uma fatia por chat em `docs/plans/`: `backend-engineer`, gate + `pr-reviewer`, marca **Estado:** `feita` no commit, e para. O chat seguinte pega a primeira fatia que não está `feita`. O fechamento é outro chat, quando todas estão `feita`. |
| `pr-review` | sim | Auditoria fechada antes do commit. O subagent `pr-reviewer` é quem roda; a skill não edita. |

`pnpm check:docs` (`scripts/check-docs/`) não é skill: `plan-not-moved`, `plan-not-in-backlog` e `roadmap-still-open` falham o comando; `plan-untracked` só avisa. O spec entra no `pnpm test`.

`create-use-case/references/factories.md` — tabela de helpers em `test/factories/` (`makeRecipe`, `makePublishableRecipe`, tags/ingredientes/chef, `makeCreateRecipeUseCaseRequest` / `makeEditRecipeUseCaseRequest` / `makePublishRecipeUseCaseRequest` / `makeUnpublishRecipeUseCaseRequest` / `makeDeleteRecipeUseCaseRequest` / `makeRegisterChefUseCaseRequest` / `makeEditChefUseCaseRequest`, e os HTTP bodies). Um fato, um arquivo.

`create-use-case/references/error-catalog.md` — 2 erros em `src/core/errors/errors`, 2 em `src/domain/application/use-cases/errors`, 7 em `src/domain/enterprise/errors`, com HTTP de mapeamento.

### 8.4 Subagents

| Arquivo | Frontmatter relevante | Por quê |
|---------|----------------------|---------|
| `backend-engineer.md` | `model: inherit`; description de delegação proativa para feature multi-arquivo em `src/domain` ou `src/infra` | Implementa; contexto limpo. Numa fatia, segue a **Receita** e devolve as decisões que o código não mostra, para o corpo do commit. Não grava repasse, não se revisa e não commita. |
| `pr-reviewer.md` | `model: composer-2.5`; `readonly: true`; gatilhos *verifique / valida / confere / revisa / pronto para commit* | Roda a skill `pr-review` e cola o relatório. Gate sem `--fix`; e2e quando o diff toca HTTP, auth, database ou `prisma/`; sem Postgres, `e2e n.a.`. `pnpm build` escreve `dist/` (output de compile, não source) — isso é permitido. |

O `pr-reviewer` existe porque revisão independente em contexto limpo não cabe numa skill: skill não isola a janela e não impede o mesmo agente de “corrigir” enquanto valida.

### 8.5 Hooks

`.cursor/hooks.json`:

```json
{
  "version": 1,
  "hooks": {
    "afterFileEdit": [{ "command": ".cursor/hooks/track-edit.sh", "timeout": 5 }],
    "stop": [{ "command": ".cursor/hooks/verify-stop.sh", "timeout": 180, "loop_limit": 3 }],
    "beforeShellExecution": [{ "command": ".cursor/hooks/deny-destructive-db.sh", "timeout": 5 }],
    "beforeReadFile": [{ "command": ".cursor/hooks/deny-env-read.sh", "timeout": 5, "failClosed": true }]
  }
}
```

| Script | Evento | Comportamento real |
|--------|--------|-------------------|
| `track-edit.sh` | `afterFileEdit` | Grava `file_path` por conversa em `$XDG_RUNTIME_DIR/cursor-hooks/`. Não reescreve o arquivo. |
| `verify-stop.sh` | `stop` (`loop_limit: 3`) | Lê o JSON do stdin (o `cat` sozinho descartava o payload e o hook saía em `{}`). Se `status` = `completed`, roda `eslint --max-warnings 0` (sem `--fix`) e `vitest related --run` nos `.ts` gravados em `src/`, `test/` e `scripts/` (exceto `*.e2e-spec.ts`). Se algum arquivo editado está em `docs/plans/` ou é `docs/regras-de-negocio.md`, roda `pnpm check:docs`. Sucesso apaga a lista; falha → `followup_message`. |
| `deny-destructive-db.sh` | `beforeShellExecution` | `deny` em `prisma migrate reset` e `db push` com `--force-reset` / `--accept-data-loss`. |
| `deny-env-read.sh` | `beforeReadFile` (`failClosed`) | `deny` em `.env` e `.env.*`; permite `.env.example`. |

Typecheck e `pnpm test` (suite inteira) **não** estão no `stop`: ficam no gate do `AGENTS.md` e no `pr-reviewer`. E2e idem (Postgres). `check:docs` no `stop` só dispara quando o registro de planos foi editado; no gate ele roda sempre.

### 8.6 O que saiu do README

A seção “Vocabulário e convenções” não existe mais. No lugar, uma linha aponta para o `AGENTS.md`. Camadas e `@Injectable`/ports/Prisma `User` foram para o `AGENTS.md`; `DifficultyLevel`, rotas públicas e `CurrentUser` foram para `infra-layer.mdc`.

O README continua página de produto (visão, stack resumida, setup, scripts). A seção **Scripts** ainda descreve `pnpm lint` só como “ESLint” (sem dizer que modifica arquivos) e omite `typecheck` e `format` — isso ficou de fora da extração de convenções; a fonte para o agente é o `AGENTS.md`.

`docs/plans/completed/plano-melhorias-fundacao.md` não foi editado: menções ao README e à skill antiga são registro de decisão concluída.

---

## 9. Padrões de autoria (anti-recaída)

1. `.cursor/rules/` aceita **só** `.mdc`.
2. `name` da skill = nome da pasta.
3. `description` sempre “faz X. Use when Y” — em rules com glob, skills e subagents.
4. Referenciar arquivo (`@caminho` ou link) em vez de colar conteúdo.
5. Um fato vive em **um** arquivo. Se aparece em dois, o segundo referencia o primeiro.
6. Nenhuma rule com `alwaysApply: true`.
7. Princípio → rule. Passos → skill. Garantia → hook. Contexto limpo → subagent. Sempre → `AGENTS.md`.
8. Utilitário novo só passa se sobrevive aos três testes da §5.1 — repetição, esquecimento, natureza.
