# Arquitetura de UI, Fluxo de Telas e Design Tokens

Este documento define o mapa de navegação (`expo-router`), os tokens visuais e os wireframes de referência das telas do **Meu IPCA** para Android. Modelos menores devem seguir exatamente esta estrutura de rotas e estados de tela.

---

## 1. Mapa de Rotas (`app/` — Expo Router)

```text
app/
├── _layout.tsx                  # Root Stack: inicializa SQLite, checa onboarding_completed
├── onboarding/
│   ├── _layout.tsx              # Stack sem header padrão (navegação por passos)
│   ├── index.tsx                # Passo 1: Boas-vindas + Seleção de Estado (UF) e Cidade
│   ├── basket.tsx               # Passo 2: Perfis rápidos + seleção dos itens (catálogo de 72)
│   └── weights.tsx              # Passo 3: Definir pesos (R$/mês ou Baixo/Médio/Alto) + concluir
├── (tabs)/
│   ├── _layout.tsx              # Bottom Tabs (4 abas): Resumo, Cesta, Histórico, Ajustes
│   ├── index.tsx                # Aba 1 (Dashboard): Meu IPCA vs Oficial + Top Vilões/Alívios
│   ├── basket.tsx               # Aba 2 (Minha Cesta): Itens ativos, pesos, busca, adicionar item
│   ├── history.tsx              # Aba 3 (Histórico): Gráfico 12M (Meu IPCA vs Oficial) + tabela mensal
│   └── settings.tsx             # Aba 4 (Ajustes): Cidade/UF, modo de peso, sync IBGE, backup JSON
├── catalog.tsx                  # Modal: Catálogo completo (72 itens + busca + filtro por grupo + criar item customizado)
└── item/
    └── [id].tsx                 # Detalhe do item: gráfico de variação + lançar preço próprio mensal (modo híbrido)
```

---

## 2. Design Tokens (`src/theme/tokens.ts`)

Estilo visual: **Fintech brasileira limpa e legível** (alto contraste, cards com borda sutil, tipografia tabular para números `fontVariant: ['tabular-nums']`).

```typescript
export const colors = {
  // Superfícies (Tema Claro padrão; suporte a tema escuro na Fase 7)
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F5F9',
  border: '#E2E8F0',

  // Textos
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',

  // Marca
  primary: '#1E40AF',        // Azul institucional confiável
  primaryLight: '#DBEAFE',
  accent: '#0D9488',         // Verde-água para destaques

  // Semântica de Inflação (ATENÇÃO: inflação alta = ruim/vermelho, deflação = bom/verde)
  inflationUp: '#DC2626',    // Preço subiu / acima do oficial
  inflationUpBg: '#FEE2E2',
  inflationDown: '#16A34A',  // Preço caiu / abaixo do oficial
  inflationDownBg: '#DCFCE7',
  inflationNeutral: '#64748B',
  inflationNeutralBg: '#F1F5F9',

  // Alertas
  warning: '#D97706',
  warningBg: '#FEF3C7',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 9999,
};
```

> **Regra de UX Crítica para Inflação:** Em gráficos e badges de inflação, **subida de preço (`+`) é ruim (vermelho)** e **queda de preço (`-`) é boa (verde)** — o inverso de aplicativos de ações/investimentos! Nunca inverter essa convenção.

---

## 3. Wireframes das Telas Principais

### 3.1. Onboarding — Passo 1: Estado e Cidade (`app/onboarding/index.tsx`)

```text
+------------------------------------------+
| Passo 1 de 3                             |
|                                          |
| Monte o seu próprio IPCA                 |
| A inflação oficial usa uma cesta média   |
| do Brasil. Vamos medir o impacto real    |
| no seu bolso, na sua cidade.             |
|                                          |
| Estado (UF)                              |
| [ São Paulo (SP)                     v ] |
|                                          |
| Cidade                                   |
| [ Buscar cidade...                     ] |
|   • São Paulo  (selecionada)             |
|   • Campinas                             |
|   • Santos                               |
|                                          |
| +--------------------------------------+ |
| | ℹ️ Referência IBGE: RM São Paulo - SP | |
| | Cobertura oficial direta do IBGE.    | |
| +--------------------------------------+ |
|                                          |
| [          Continuar  →                ] |
+------------------------------------------+
```

### 3.2. Aba 1: Dashboard (`app/(tabs)/index.tsx`)

```text
+------------------------------------------+
| Meu IPCA            📍 São Paulo, SP  ↻  |
| < Novembro de 2026 >   [Mensal|Ano|12M]  |
+------------------------------------------+
| +--------------------------------------+ |
| | SEU IPCA (NOV/2026)                  | |
| |   +0,68%        [ +0,32 p.p. vs BR ] | |
| |                                      | |
| | Oficial RM SP: +0,22% | Brasil: +0,36%| |
| | ℹ️ 22 itens • 100% da cesta coberta   | |
| +--------------------------------------+ |
|                                          |
| O que mais pesou no seu bolso            |
| +--------------------------------------+ |
| | 🔴 Contrafilé      +4,20%  (+0,21pp) | |
| | 🔴 Café moído      +5,80%  (+0,14pp) | |
| | 🔴 Conta de luz    +1,90%  (+0,12pp) | |
| +--------------------------------------+ |
|                                          |
| O que aliviou no mês                     |
| +--------------------------------------+ |
| | 🟢 Tomate         -8,40%  (-0,09pp)  | |
| | 🟢 Gasolina       -0,60%  (-0,05pp)  | |
| +--------------------------------------+ |
|                                          |
| Impacto por Grupo (barras horizontais)   |
| Alimentação   ████████░░  +0,38 p.p.     |
| Habitação     ████░░░░░░  +0,18 p.p.     |
| Transportes   ██░░░░░░░░  +0,12 p.p.     |
+------------------------------------------+
| [Resumo] [Cesta] [Histórico] [Ajustes]   |
+------------------------------------------+
```

### 3.3. Aba 2: Minha Cesta (`app/(tabs)/basket.tsx`)

```text
+------------------------------------------+
| Minha Cesta (22 itens)        [+ Item]   |
| Modo peso: [ R$/mês ] [ Baixo/Méd/Alto ] |
| Total mensal estimado: R$ 4.250,00       |
+------------------------------------------+
| [ Buscar na minha cesta...             ] |
| [Todos] [Alim.] [Habit.] [Transp.] ...   |
|                                          |
| ALIMENTAÇÃO E BEBIDAS (34,1% da cesta)   |
| +--------------------------------------+ |
| | Café moído           [IBGE] [+5,8%]  | |
| | R$ 80,00/mês (1,9%)   [Lançar preço] | |
| +--------------------------------------+ |
| | Arroz             [SEU PREÇO] [+2,1%]| |
| | R$ 60,00/mês (1,4%)   [Editar preço] | |
| +--------------------------------------+ |
|                                          |
| HABITAÇÃO (42,0% da cesta)               |
| +--------------------------------------+ |
| | Aluguel residencial  [IBGE] [+0,4%]  | |
| | R$ 1.800,00/mês (42%) [Lançar preço] | |
| +--------------------------------------+ |
+------------------------------------------+
```

### 3.4. Tela Detalhe do Item & Preço Próprio (`app/item/[id].tsx`)

```text
+------------------------------------------+
| ←  Café moído                            |
| Grupo: Alimentação • Pacote 500 g        |
+------------------------------------------+
| Peso na sua cesta                        |
| Gasto mensal: R$ [ 80,00 ]  (1,9% total) |
| Nível rápido: [Baixo] [Médio*] [Alto]    |
| [x] Item ativo no cálculo                |
+------------------------------------------+
| Meus Preços Pagos (Opcional)             |
| Quando você informa 2 meses seguidos,    |
| usamos a sua variação real no lugar do   |
| IBGE para este item.                     |
|                                          |
| Mês: [ Nov/2026 ]  Valor: R$ [ 24,90 ]   |
| Nota: [ Supermercado X               ]   |
| [ Salvar preço de Nov/2026 ]             |
|                                          |
| Histórico de preços & variações (12M)    |
| Nov/26 | R$ 24,90 (Seu: +8,3%) | IBGE +5,8%|
| Out/26 | R$ 23,00 (Base)       | IBGE +2,1%|
| Set/26 | —                     | IBGE +1,4%|
+------------------------------------------+
```

---

## 4. Estados Obrigatórios em Toda Tela com Dados

Modelos menores devem implementar os **4 estados** em cada tela principal (nunca deixar tela em branco):
1. **Loading:** `ActivityIndicator` centralizado ou skeleton simples com texto curto (*"Buscando dados oficiais do IBGE..."*).
2. **Empty:** Mensagem clara + botão de ação (ex.: se o usuário desativar todos os itens → *"Sua cesta está vazia. Adicione itens para calcular seu IPCA."* + botão `"Adicionar itens"`).
3. **Offline / Erro de Rede:** Banner discreto no topo (*"Sem conexão — exibindo últimos dados salvos de Nov/2026"*) + botão `"Tentar novamente"`. **Nunca bloquear o app offline se já houver cache SQLite.**
4. **Cobertura Parcial:** Badge amarelo discreto quando `coverageRatio < 1` explicando quantos itens ficaram fora do cálculo daquele mês por ausência de dado IBGE ou preço próprio.
