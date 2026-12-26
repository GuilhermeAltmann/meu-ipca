# Especificação Matemática do Motor de Cálculo (`src/domain/calculator.ts`)

Este documento define **exatamente** como o **Meu IPCA** calcula a inflação pessoal mensal, acumulada e por grupo/item. Todo o motor de cálculo deve ser implementado como **funções puras** (sem chamadas ao SQLite, sem `fetch`, sem `Date.now()`), com **100% de cobertura de testes unitários** em `src/domain/__tests__/calculator.test.ts`.

---

## 1. Peso Bruto de Cada Item (`rawWeight`)

Consideramos apenas itens ativos (`item.isActive === true`):

1. **Modo Valor Mensal (`weightMode === 'currency'`):**
   - `rawWeight(i) = Math.max(0, item.monthlySpendBrl)`
2. **Modo Nível Rápido (`weightMode === 'level'`):**
   - `importanceLevel = 1` (Baixo) → `rawWeight = 1`
   - `importanceLevel = 2` (Médio) → `rawWeight = 2`
   - `importanceLevel = 3` (Alto) → `rawWeight = 4`
   - *Justificativa:* a progressão geométrica `1 / 2 / 4` diferencia claramente gastos pesados (ex.: aluguel/gasolina) de gastos leves (ex.: sabonete/detergente) sem exigir valores em reais.

---

## 2. Resolução da Variação Mensal de um Item no Período `p` (`resolveItemMonthlyVariation`)

Para cada item ativo $i$ e período $p$ (`'YYYYMM'`), o período imediatamente anterior é $p_{-1}$ (ex.: se $p = \text{'202601'}$, então $p_{-1} = \text{'202512'}$).

A variação percentual mensal $v_{i,p}$ (em pontos percentuais, ex.: `2.5` significa `+2,5%`) segue a seguinte **hierarquia híbrida de prioridade**:

1. **Prioridade 1 — Preço Próprio do Usuário (`source = 'user_price'`):**
   - Se existir `user_price_logs` para o item $i$ no período $p$ (`price_curr > 0`) **E** no período $p_{-1}$ (`price_prev > 0`):
     $$v_{i,p} = \left(\frac{\text{price\_curr} - \text{price\_prev}}{\text{price\_prev}}\right) \times 100$$
2. **Prioridade 2 — Dado Oficial do IBGE (`source = 'ibge'`):**
   - Se o item não é customizado (`ibgeCode !== null`) e existe observação IBGE (`variableId = '63'`) para `(locality, ibgeCode, p)` com `value !== null`:
     $$v_{i,p} = \text{ibgeValue}$$
3. **Indisponível (`source = 'unavailable'`):**
   - Caso não haja par de preços próprios `(p-1, p)` nem dado válido do IBGE (por exemplo: item customizado com apenas 1 mês lançado, ou subitem `".."` na região):
     $$v_{i,p} = \text{null}$$

> **Regra de Integridade:** Quando $v_{i,p} = \text{null}$, o item **NÃO entra como `0%`**. Ele é excluído do denominador de pesos daquele mês e contabilizado em `missingItemsCount` para transparência ao usuário.

---

## 3. Cálculo do Meu IPCA Mensal (`calculateMonthlyPersonalIpca`)

Seja $A_p$ o conjunto de itens ativos com `rawWeight(i) > 0` e $v_{i,p} \neq \text{null}$ no período $p$.

1. **Soma dos pesos disponíveis:**
   $$W_p = \sum_{i \in A_p} \text{rawWeight}(i)$$
   - Se $W_p \le 0$ (nenhum item ativo com variação válida naquele mês), retorna `personalRate: null`, `coverageRatio: 0`.

2. **Peso normalizado de cada item disponível:**
   $$w_{i,p} = \frac{\text{rawWeight}(i)}{W_p} \quad \left(\sum_{i \in A_p} w_{i,p} = 1\right)$$

3. **Taxa Mensal do Meu IPCA (média ponderada — fórmula padrão do IBGE em nível mensal):**
   $$\text{MeuIPCA}_p = \sum_{i \in A_p} w_{i,p} \cdot v_{i,p}$$

4. **Contribuição individual de cada item (em pontos percentuais, p.p.):**
   $$c_{i,p} = w_{i,p} \cdot v_{i,p}$$
   - **Propriedade verificável:** $\sum_{i \in A_p} c_{i,p} = \text{MeuIPCA}_p$.

5. **Contribuição e variação por Grupo (1 a 9):**
   Para cada grupo $g$ com pelo menos 1 item em $A_p$:
   - Peso do grupo na cesta: $W_{g,p} = \sum_{i \in A_p \cap g} w_{i,p}$
   - Contribuição do grupo em p.p.: $C_{g,p} = \sum_{i \in A_p \cap g} c_{i,p}$
   - Variação média interna do grupo: $V_{g,p} = \frac{C_{g,p}}{W_{g,p}}$

6. **Cobertura do mês (`coverageRatio`):**
   $$\text{coverageRatio}_p = \frac{W_p}{\sum_{i \in \text{Ativos}} \text{rawWeight}(i)} \in [0, 1]$$
   - Se `coverageRatio < 1`, a UI exibe um selo discreto (ex.: *"Calculado com 92% da sua cesta neste mês — 1 item sem dado"*).

7. **Diferença contra o IPCA Oficial (`deltaVsOfficialPp`):**
   - Se existir IPCA oficial (local ou nacional) $O_p$ para o mês $p$:
     $$\Delta_p = \text{MeuIPCA}_p - O_p \quad (\text{em p.p.})$$

---

## 4. Cálculo de Variação Acumulada Composta (`calculateAccumulatedRate`)

**NUNCA somar percentuais mensais linearmente.** A inflação acumulada em uma janela de períodos $[p_1, p_2, \dots, p_k]$ (ex.: 3 meses, 6 meses, 12 meses ou acumulado no ano `YTD`) é sempre composta geometricamente:

$$\text{Acumulado} = \left( \prod_{t=1}^{k} \left(1 + \frac{r_t}{100}\right) - 1 \right) \times 100$$

- **Tratamento de lacunas:** Se algum período da janela tiver `r_t === null`, ignorar `null` somente se explicitamente permitido e retornar `monthsIncluded < expectedMonths` (flag `isPartial = true`), ou retornar `null` se nenhum mês válido existir.
- **Acumulado no Ano (YTD):** Todos os períodos do mesmo ano `YYYY` de `YYYY01` até o período de referência selecionado.
- **Acumulado em 12 Meses:** Os últimos 12 períodos consecutivos terminando no período de referência.

---

## 5. Arredondamento e Formatação (`src/utils/formatters.ts`)

- **Internamente:** manter precisão total de ponto flutuante (`number` IEEE-754) durante todos os cálculos intermediários (nunca arredondar antes de compor acumulados!).
- **Exibição na UI:**
  - Taxas mensais e acumuladas: `2` casas decimais com vírgula brasileira e sinal explícito quando positivo (ex.: `+0,42%`, `-0,18%`, `0,00%`).
  - Contribuições em p.p.: `2` casas decimais (ex.: `+0,19 p.p.`).
  - Valores monetários: `R$ 1.250,00` (`Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`).
  - Período `'202611'` → `'Nov/2026'` (curto) ou `'Novembro de 2026'` (longo).

---

## 6. Casos de Borda Obrigatórios

| Cenário | Comportamento Esperado |
| :--- | :--- |
| Cesta vazia (0 itens ativos) | `personalRate = null`, `itemResults = []`, `groupResults = []`, sem crash/NaN |
| Todos os itens com `monthlySpendBrl = 0` no modo `'currency'` | `personalRate = null`, `coverageRatio = 0`, sem divisão por zero (`NaN`/`Infinity`) |
| Todos os itens com dado IBGE `null` no mês | `personalRate = null`, `missingItemsCount = totalActive` |
| 1 item com IBGE `null` e 2 itens válidos | Exclui o item `null`, renormaliza pesos dos 2 válidos para somar `1.0`, `coverageRatio < 1` |
| Item com preço próprio apenas no mês atual (sem mês anterior) | Não consegue calcular variação própria → faz fallback para IBGE se houver `ibgeCode`, ou `unavailable` se for item customizado |
| Item com preço próprio no mês anterior E no mês atual | Usa a variação própria e ignora o dado IBGE naquele mês (`source = 'user_price'`) |
| Deflação (variações negativas, ex. `-2.5%`) | Funciona normalmente tanto na média mensal quanto na composição `1 + (-2.5 / 100) = 0.975` |
| Transição de ano (`previousPeriod('202601')`) | Retorna `'202512'` |

---

## 7. Casos de Teste "Golden" (Copiar para `calculator.test.ts`)

Estes 5 casos possuem resultados pré-calculados com precisão exata. Todos devem passar com tolerância `toBeCloseTo(expected, 4)`.

### Caso G1 — Média Ponderada por R$ (2 itens)
- **Entradas (`weightMode = 'currency'`, período `'202611'`):**
  - Aluguel: `monthlySpendBrl = 2000`, variação IBGE = `+0.50%`
  - Gasolina: `monthlySpendBrl = 500`, variação IBGE = `+4.00%`
- **Pesos normalizados:** Aluguel = `2000 / 2500 = 0.8`, Gasolina = `500 / 2500 = 0.2`
- **Esperado:**
  - Contribuição Aluguel: `0.8 * 0.50 = +0.40 p.p.`
  - Contribuição Gasolina: `0.2 * 4.00 = +0.80 p.p.`
  - `personalRate`: **`1.20%`**
  - `coverageRatio`: **`1.0`**

### Caso G2 — Modo Nível Rápido (`1 / 2 / 4`)
- **Entradas (`weightMode = 'level'`, período `'202611'`):**
  - Item A (`importanceLevel = 3` → peso `4`), variação = `+1.00%`
  - Item B (`importanceLevel = 2` → peso `2`), variação = `-0.50%`
  - Item C (`importanceLevel = 1` → peso `1`), variação = `+4.00%`
- **Peso total:** `4 + 2 + 1 = 7`
- **Esperado:**
  - `personalRate`: `(4*1.00 + 2*(-0.50) + 1*4.00) / 7 = 7.00 / 7 =` **`1.00%`**

### Caso G3 — Override por Preço Próprio (Híbrido)
- **Entradas (`weightMode = 'currency'`, período `'202611'`):**
  - Café (`monthlySpendBrl = 100`, IBGE = `+1.00%`): preço próprio `202610 = R$ 20,00`, `202611 = R$ 25,00` → variação própria = `(25 - 20) / 20 * 100 = +25.00%`
  - Arroz (`monthlySpendBrl = 100`, IBGE = `-1.00%`): sem preço próprio → usa IBGE `-1.00%`
- **Esperado:**
  - Café: `source = 'user_price'`, `variation = 25.0`
  - Arroz: `source = 'ibge'`, `variation = -1.0`
  - `personalRate`: `(0.5 * 25.0) + (0.5 * -1.0) =` **`12.00%`**

### Caso G4 — Renormalização com Item Sem Dado (`null`)
- **Entradas (`weightMode = 'currency'`, período `'202611'`):**
  - Aluguel: `monthlySpendBrl = 1000`, IBGE = `+1.00%`
  - Metrô: `monthlySpendBrl = 500`, IBGE = `null` (sem metrô na cidade)
  - Energia: `monthlySpendBrl = 1000`, IBGE = `+3.00%`
- **Esperado:**
  - Soma total ativa = `2500`; soma disponível = `2000`
  - `coverageRatio`: `2000 / 2500 =` **`0.8`**
  - `missingItemsCount`: **`1`**
  - Pesos renormalizados: Aluguel `0.5`, Energia `0.5`
  - `personalRate`: `0.5 * 1.00 + 0.5 * 3.00 =` **`2.00%`** (e NÃO `1.60%`!)

### Caso G5 — Acumulado Composto (3 meses com deflação no meio)
- **Entradas:** taxas mensais `[1.00, -0.50, 2.00]`
- **Cálculo exato:** `(1.01 * 0.995 * 1.02 - 1) * 100 = (1.025049 - 1) * 100`
- **Esperado:** **`2.5049%`** (soma linear errada daria `2.5000%`)
