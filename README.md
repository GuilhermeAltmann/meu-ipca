# Meu IPCA

Aplicativo **Android** (React Native + Expo + TypeScript) para você montar o **seu próprio índice de inflação pessoal** e acompanhar, mês a mês, como a alta (ou queda) dos preços realmente atinge o seu bolso na sua cidade.

---

## Por que o Meu IPCA existe?

O **IPCA oficial do IBGE** mede a inflação média de uma cesta padrão brasileira. Porém, na prática, a inflação sentida varia muito de pessoa para pessoa:

- Quem não tem carro não sente diretamente a alta da gasolina ou do seguro veicular.
- Quem paga aluguel, plano de saúde ou mensalidade escolar sofre impactos muito diferentes de quem mora em imóvel próprio ou usa transporte público.
- Os preços também variam bastante de acordo com a **região e cidade** onde você mora.

O **Meu IPCA** resolve isso permitindo que você:
1. Selecione seu **Estado (UF) e Cidade** (todos os 27 estados e municípios do Brasil, com mapeamento transparente para as 16 áreas oficiais de coleta do IPCA do IBGE + fallback nacional).
2. Escolha os itens que realmente fazem parte do seu dia a dia a partir de um **catálogo curado de 72 itens oficiais do IPCA** (cobrindo todos os 9 grupos do IBGE) e ainda crie **itens customizados**.
3. Defina o **peso de cada item** de duas formas: pelo **gasto mensal estimado em R$** (máxima precisão) ou por **nível de relevância rápido** (*Baixo / Médio / Alto*).
4. Combine o melhor dos dois mundos (**modo híbrido**): atualização automática pelas variações oficiais mensais do IBGE (Tabela 7060) **+ opção de lançar o preço real que você pagou** no mercado/serviço para sobrescrever a variação oficial daquele item no mês.

---

## Principais Funcionalidades (MVP Android)

- **100% Local e Privado (Offline-First):** Sem cadastro, sem login, sem servidores próprios. Todos os seus dados ficam salvos apenas no seu celular (SQLite local).
- **Onboarding guiado em 3 passos:** Estado/Cidade → Perfis rápidos e seleção de itens → Definição de pesos.
- **Dashboard comparativo:** Seu IPCA do mês, acumulado no ano e em 12 meses lado a lado com o **IPCA Oficial Regional** e o **IPCA Brasil**.
- **Ranking de vilões e alívios:** Veja exatamente quais itens e grupos mais puxaram a sua inflação para cima ou para baixo (em `%` e em pontos percentuais `p.p.`).
- **Catálogo com 72 itens reais do IBGE + itens manuais:** Busca instantânea (sem acento), filtro por grupo e ativação/pausa de itens sem perder histórico.
- **Lançamento de preços próprios (Híbrido):** Registre quanto você pagou mês a mês em itens-chave (ex.: café, aluguel, gasolina) para calcular sua inflação real naquele item.
- **Histórico de 12 meses:** Gráfico comparativo (Meu IPCA vs Oficial) e tabela mês a mês.
- **Backup local em JSON:** Exporte e importe sua cesta e histórico de preços quando trocar de aparelho.

---

## Arquitetura & Stack Técnica

- **Mobile:** React Native + Expo (Managed Workflow) + TypeScript (`strict`)
- **Navegação:** Expo Router (abas inferiores + modais + stack de onboarding)
- **Persistência:** `expo-sqlite` (SQLite local com migrações versionadas)
- **Estado:** Zustand (sincronizado com repositórios SQLite)
- **Dados Oficiais:**
  - **API v3 de Agregados do IBGE (Tabela 7060 — IPCA):** variações mensais oficiais por subitem (`c315`) e localidade (`N1`, `N6`, `N7`).
  - **API v1 de Localidades do IBGE:** lista completa de estados e municípios brasileiros (com cache offline).
- **Testes:** Jest (testes unitários offline para motor matemático, parser IBGE e resolução geográfica).

---

## Como o Cálculo Funciona (Resumo)

1. **Variação de cada item no mês:**
   - Se o usuário lançou o preço pago no mês atual **e** no mês anterior, usa a variação real: `(preço_atual - preço_anterior) / preço_anterior × 100`.
   - Caso contrário, usa a variação mensal oficial do IBGE (`variável 63`) para a localidade de referência do usuário.
   - Se o dado não estiver disponível naquele mês (ex.: `".."` no IBGE ou item customizado com apenas 1 mês), o item **não** vira `0%`: ele é excluído do denominador naquele mês com renormalização proporcional dos pesos restantes e aviso de cobertura parcial.
2. **Meu IPCA mensal:** média ponderada das variações dos itens disponíveis pelos pesos normalizados da cesta do usuário.
3. **Acumulado (Ano / 12 meses):** composição geométrica exata `∏(1 + r_t/100) - 1` (nunca soma linear).

Detalhes completos e casos de teste numéricos em [`docs/CALCULATION_SPEC.md`](docs/CALCULATION_SPEC.md).

---

## Estrutura da Documentação do Projeto

Este repositório foi estruturado para permitir desenvolvimento incremental de alta precisão (incluindo por modelos menores de IA):

- [`GEMINI.md`](GEMINI.md) — Guia de engenharia, convenções, stack travada e regras de execução para agentes.
- [`ROADMAP.md`](ROADMAP.md) — Plano granular em **7 fases e 30 tarefas atômicas** com dependências e critérios de aceite.
- [`docs/IBGE_API_AND_CATALOG.md`](docs/IBGE_API_AND_CATALOG.md) — Endpoints oficiais da API v3 do IBGE, tabela de 16 regiões/municípios e os **72 itens com códigos `c315` verificados**.
- [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md) — Schema SQLite completo, tipos TypeScript e política de cache.
- [`docs/CALCULATION_SPEC.md`](docs/CALCULATION_SPEC.md) — Fórmulas matemáticas, casos de borda e 5 casos de teste "golden".
- [`docs/UI_ARCHITECTURE.md`](docs/UI_ARCHITECTURE.md) — Mapa de rotas, design tokens e wireframes ASCII das telas.

---

## Como Rodar Localmente (após Fase 1 do Roadmap)

### Pré-requisitos
- Node.js 20+ (`npm` ou `pnpm`)
- Android Studio (emulador Android) ou aplicativo **Expo Go** instalado em um celular Android

### Comandos
```bash
# Instalar dependências
npm install

# Checar tipagem TypeScript
npx tsc --noEmit

# Rodar suíte de testes unitários (100% offline)
npm test

# Iniciar servidor Expo para Android
npx expo start --android
```

---

## Fonte dos Dados e Aviso Legal

Os dados oficiais de variação de preços e localidades são obtidos diretamente das APIs públicas abertas do **IBGE — Instituto Brasileiro de Geografia e Estatística** (Pesquisa IPCA, Agregado SIDRA `7060`, e API de Localidades). Este projeto é independente e não possui vínculo oficial com o IBGE.
