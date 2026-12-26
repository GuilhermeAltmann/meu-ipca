# GEMINI.md — Guia de Desenvolvimento para Agentes e Modelos Menores

> **Leia este arquivo inteiro antes de escrever qualquer código.** Este projeto foi planejado em especificações modulares e tarefas atômicas para ser desenvolvido com segurança, previsibilidade e baixo consumo de contexto por modelos de IA menores.

---

## 1. Visão do Projeto

**Meu IPCA** é um aplicativo **Android (React Native + Expo + TypeScript)**, **100% local (offline-first, sem login e sem backend próprio)**, onde o usuário monta sua própria cesta de inflação a partir de um catálogo curado de **72 itens reais do IPCA do IBGE** (mais itens customizados manuais), escolhe seu **Estado (UF) e Cidade**, define o peso de cada item (**valor gasto mensal em R$** ou **nível rápido Baixo/Médio/Alto**) e acompanha mês a mês como a inflação real atinge o seu bolso — comparando seu índice pessoal com o IPCA oficial regional e nacional.

- **Modo Híbrido de Preços:** por padrão, o app puxa automaticamente as variações mensais oficiais da **API v3 de Agregados do IBGE (Tabela 7060)** para a região/município do usuário. Opcionalmente, o usuário pode lançar o preço real que pagou em cada mês por qualquer item; havendo 2 meses consecutivos de preço próprio, o motor de cálculo usa a variação real do usuário no lugar da média do IBGE para aquele item.

---

## 2. Mapa da Documentação (Leia Apenas o que Sua Tarefa Precisar)

Antes de iniciar uma tarefa do `ROADMAP.md`, leia **somente** os arquivos de especificação relacionados à sua tarefa para manter o contexto enxuto:

| Arquivo | Quando ler |
| :--- | :--- |
| [`ROADMAP.md`](ROADMAP.md) | **Sempre** — contém a lista ordenada de tarefas atômicas (`T01`..`T30`), dependências e critérios de aceite. |
| [`docs/IBGE_API_AND_CATALOG.md`](docs/IBGE_API_AND_CATALOG.md) | Tarefas de catálogo de itens, UFs/cidades, resolução geográfica e cliente HTTP do IBGE. |
| [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md) | Tarefas de banco SQLite (`expo-sqlite`), migrações, repositórios e tipos de domínio. |
| [`docs/CALCULATION_SPEC.md`](docs/CALCULATION_SPEC.md) | Tarefas do motor matemático (`calculator.ts`), utilitários de período, formatadores e testes unitários. |
| [`docs/UI_ARCHITECTURE.md`](docs/UI_ARCHITECTURE.md) | Tarefas de navegação (`expo-router`), tema/tokens e telas. |

---

## 3. Stack Travada (NÃO Trocar Bibliotecas sem Aprovação)

| Camada | Tecnologia Obrigatória | Observações |
| :--- | :--- | :--- |
| Framework | **Expo (Managed Workflow) + React Native** | Alvo primário: **Android** (`minSdkVersion` padrão do Expo SDK 52+) |
| Linguagem | **TypeScript (`strict: true`)** | Proibido usar `any` implícito ou explícito sem justificativa |
| Navegação | **Expo Router (`app/` file-based routing)** | Não misturar com setup manual de `@react-navigation` |
| Banco Local | **`expo-sqlite` (API async moderna)** | Usar `openDatabaseAsync`, `execAsync`, `runAsync`, `getAllAsync`, `getFirstAsync`. **Proibido usar `db.transaction()` legado.** |
| Estado de App | **Zustand** (estado leve em memória sincronizado com SQLite) | SQLite é a fonte de verdade; Zustand apenas expõe estado reativo para as telas |
| Ícones | **`lucide-react-native`** (com `react-native-svg`) | Nomes dos ícones documentados em `docs/IBGE_API_AND_CATALOG.md` |
| Gráficos | **`react-native-svg`** (componentes simples e leves próprios ou `react-native-gifted-charts`) | Preferir componentes SVG simples em `src/components/charts/` para evitar bugs nativos no Android |
| HTTP | **`fetch` nativo** (com `AbortController` para timeout de 15s) | Não instalar `axios` |
| Testes | **Jest + `ts-jest` (ou `jest-expo`)** | Todos os módulos de `src/domain/`, `src/services/` e `src/utils/` devem ter testes offline (sem bater na internet real durante `npm test`) |
| Exportação | **`expo-file-system` + `expo-sharing`** | Backup/restauração local em JSON |

---

## 4. Estrutura de Pastas Canônica

Siga exatamente esta organização. Não crie pastas alternativas (`lib/`, `helpers/`, `models/` etc.):

```text
meu-ipca/
├── GEMINI.md
├── README.md
├── ROADMAP.md
├── docs/
│   ├── CALCULATION_SPEC.md
│   ├── DATABASE_SCHEMA.md
│   ├── IBGE_API_AND_CATALOG.md
│   └── UI_ARCHITECTURE.md
├── app/                          # Telas e rotas (Expo Router)
│   ├── _layout.tsx
│   ├── catalog.tsx
│   ├── item/[id].tsx
│   ├── onboarding/
│   │   ├── _layout.tsx
│   │   ├── index.tsx
│   │   ├── basket.tsx
│   │   └── weights.tsx
│   └── (tabs)/
│       ├── _layout.tsx
│       ├── index.tsx
│       ├── basket.tsx
│       ├── history.tsx
│       └── settings.tsx
└── src/
    ├── types/
    │   ├── domain.ts             # UserProfile, BasketItem, UserPriceLog, IbgeObservation
    │   └── ibge.ts               # Tipos brutos das respostas JSON do IBGE
    ├── data/
    │   ├── brazilStates.ts       # 27 UFs + capitais + fallback offline de cidades
    │   ├── ipcaGroups.ts         # 9 grupos oficiais + Índice Geral (7169)
    │   ├── ipcaCatalog.ts        # 72 itens curados com códigos c315 verificados
    │   └── starterProfiles.ts    # Perfis pré-prontos do onboarding
    ├── utils/
    │   ├── periods.ts            # previousPeriod, generatePeriodRange, formatPeriod
    │   ├── formatters.ts         # formatPercent, formatPp, formatBrl, normalizeSearchText
    │   └── ibgeParser.ts         # parseIbgeNumericValue ('-', '..', '...', 'X')
    ├── domain/
    │   ├── localityResolver.ts   # resolveIpcaLocality(uf, cityCode, preferNational)
    │   ├── calculator.ts         # Motor matemático 100% puro do Meu IPCA
    │   └── __tests__/
    │       ├── localityResolver.test.ts
    │       ├── calculator.test.ts
    │       └── periods.test.ts
    ├── db/
    │   ├── client.ts             # Singleton openDatabaseAsync('meu_ipca.db')
    │   ├── migrations.ts         # PRAGMA user_version + CREATE TABLE v1
    │   └── repositories/
    │       ├── profileRepository.ts
    │       ├── basketRepository.ts
    │       ├── priceLogRepository.ts
    │       ├── ibgeCacheRepository.ts
    │       ├── municipalityRepository.ts
    │       └── syncRepository.ts
    ├── services/
    │   ├── ibgeApi.ts            # Cliente HTTP IBGE Agregados v3 (7060) + Localidades v1
    │   ├── syncService.ts        # Orquestra fetch IBGE -> SQLite com TTL e fallback offline
    │   ├── backupService.ts      # Exportar e importar JSON local
    │   └── __tests__/
    │       └── ibgeApi.test.ts
    ├── store/
    │   └── useAppStore.ts        # Zustand store conectando repositórios e UI
    ├── theme/
    │   └── tokens.ts             # Cores, espaçamentos, raios e tipografia
    └── components/
        ├── ui/                   # Card, Button, Badge, SearchInput, EmptyState, OfflineBanner
        ├── charts/               # LineComparisonChart.tsx, GroupImpactBars.tsx
        └── domain/               # BasketItemRow.tsx, PeriodSelector.tsx, PriceLogModal.tsx
```

---

## 5. Regras Inegociáveis (Anti-Alucinação para Modelos Menores)

1. **Uma tarefa por vez:** Execute **exatamente uma tarefa (`TXX`)** do `ROADMAP.md` por turno/PR, respeitando suas dependências. Não antecipe código de tarefas futuras nem refatore arquivos fora do escopo da tarefa.
2. **Proibido inventar códigos do IBGE:** Todo código `c315`, variável (`63`, `69`, `2265`, `66`), nível (`N1`, `N6`, `N7`) e código territorial DEVE vir literalmente de `docs/IBGE_API_AND_CATALOG.md`.
3. **Use API v3 de Agregados, NÃO o SIDRA legado:** Sempre consultar `https://servicodados.ibge.gov.br/api/v3/agregados/7060/...` (nunca `apisidra.ibge.gov.br`, que bloqueia clientes com Cloudflare).
4. **Valores especiais do IBGE:** `"-"` vira `0`. `".."`, `"..."` e `"X"` viram `null` (NUNCA `0`).
5. **Matemática composta obrigatória:** Inflação acumulada em múltiplos meses é sempre produto composto `∏(1 + r/100) - 1`, NUNCA soma linear.
6. **Sem divisão por zero / `NaN`:** Toda divisão em `calculator.ts` deve checar denominador `> 0` e retornar `null` de forma limpa.
7. **Semântica de cores de inflação:** Subida (`+`) = vermelho (`colors.inflationUp`), Queda (`-`) = verde (`colors.inflationDown`).
8. **Lógica de negócio fora de componentes React:** Componentes em `app/` e `src/components/` NÃO fazem `fetch` nem SQL diretamente. Eles consomem `useAppStore` ou serviços de `src/services/`.
9. **Testes offline determinísticos:** `npm test` NUNCA pode depender de acesso à internet. Mocke `fetch` com fixtures JSON reais baseadas no formato documentado em `docs/IBGE_API_AND_CATALOG.md`.
10. **Textos da UI em Português (pt-BR):** Toda interface voltada ao usuário (labels, mensagens de erro, estados vazios, formatação numérica com vírgula decimal) deve estar em português do Brasil natural. Código (nomes de arquivos, variáveis, tipos e funções) deve estar em inglês técnico limpo.

---

## 6. Workflow Obrigatório ao Executar uma Tarefa

Sempre siga esta sequência ao pegar uma tarefa `TXX` do `ROADMAP.md`:

1. **Ler a definição de `TXX`** no `ROADMAP.md` e conferir se todas as tarefas em `Dependências` estão marcadas como `[x]`.
2. **Ler apenas os arquivos de `docs/` citados** na tarefa e os arquivos de código já existentes que ela importa.
3. **Implementar exatamente os arquivos listados** na tarefa, respeitando as assinaturas e contratos definidos.
4. **Rodar validação obrigatória antes de encerrar:**
   ```bash
   npx tsc --noEmit
   npm test
   ```
   *(Se a tarefa incluir linter configurado após `T01`, rodar também `npm run lint`.)*
5. **Atualizar o `ROADMAP.md`:** Marcar `[x]` na tarefa concluída e, se houver alguma observação relevante para o próximo agente (ex.: nome de constante ou detalhe de plataforma), registrar em uma linha curta na seção de notas de handoff do `ROADMAP.md`.
6. **Relatar de forma objetiva:** Quais arquivos foram criados/editados, resultado de `tsc` e `npm test`, e qual é a próxima tarefa desbloqueada.

---

## 7. Armadilhas Comuns no Expo / React Native (Evitar)

- **Não usar `expo-sqlite` API antiga (`openDatabase`, `db.transaction`):** No Expo SDK 52+, usar `openDatabaseAsync` / `runAsync` / `getAllAsync` / `getFirstAsync`.
- **Não usar `Intl.NumberFormat` sem fallback seguro em testes antigos ou Hermes sem ICU:** Hermes moderno no Android suporta `Intl.NumberFormat('pt-BR')`, mas mantenha os formatadores isolados em `src/utils/formatters.ts` com testes unitários.
- **Não travar o app quando offline:** Sempre ler do SQLite primeiro, exibir os dados em cache imediatamente e tentar sincronizar o IBGE em segundo plano (ou via botão atualizar).
- **Não usar `ScrollView` envolvendo `FlatList` na mesma direção:** Use `FlatList` com `ListHeaderComponent` / `ListFooterComponent` ou `SectionList`.
- **Atenção ao teclado numérico no Android (`decimal-pad`):** Usuários brasileiros podem digitar vírgula (`,`) ou ponto (`.`). Crie um helper `parseBrlInput(text: string): number | null` em `src/utils/formatters.ts` que aceite ambos corretamente!
