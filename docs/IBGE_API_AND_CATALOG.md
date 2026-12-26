# Especificação da API do IBGE, Localidades e Catálogo Oficial (72 Itens)

Este documento é a **fonte única de verdade** para toda integração externa do aplicativo **Meu IPCA** com as APIs públicas do IBGE. Modelos de desenvolvimento **nunca devem inventar** códigos `c315`, variáveis ou códigos territoriais — utilize exclusivamente os valores documentados aqui.

---

## 1. Endpoints Oficiais Utilizados

> **Atenção crítica (Cloudflare no SIDRA legado):** Desde setembro de 2026, o endpoint legado `apisidra.ibge.gov.br/values/...` pode retornar desafios Cloudflare (HTTP 403) em clientes automatizados/mobile. Por isso, o aplicativo **DEVE usar como fonte primária a API v3 de Agregados do IBGE (`servicodados.ibge.gov.br/api/v3/agregados/7060/...`)**.

### 1.1. Agregado 7060 — IPCA Mensal (API v3 de Agregados)

- **Tabela / Agregado:** `7060` (*IPCA - Variação mensal, acumulada no ano, acumulada em 12 meses e peso mensal, para o índice geral, grupos, subgrupos, itens e subitens — a partir de janeiro/2020*)
- **Periodicidade:** Mensal (`YYYYMM`, ex.: `202611`)
- **Divulgação oficial:** Mensalmente pelo IBGE (geralmente por volta do dia 10 do mês seguinte).
- **Limite por requisição:** Máximo de `100.000` valores por chamada (`categorias × períodos × localidades ≤ 100.000`). Com 73 categorias (`7169` + 72 itens), 12 períodos e 1 localidade, temos `73 × 12 × 1 = 876` valores (muito abaixo do limite).

#### Variáveis da Tabela 7060

| Código | Nome Oficial | Unidade | Uso no App |
| :--- | :--- | :---: | :--- |
| `63` | IPCA - Variação mensal | `%` | **Principal** — usado no cálculo do Meu IPCA mensal e série histórica |
| `69` | IPCA - Variação acumulada no ano | `%` | Referência oficial (YTD) para comparação no Dashboard |
| `2265` | IPCA - Variação acumulada em 12 meses | `%` | Referência oficial (12M) para comparação no Dashboard |
| `66` | IPCA - Peso mensal | `%` | Opcional — peso oficial do IBGE para comparação educativa ("Peso no IBGE vs Seu peso") |

#### URLs Canônicas

1. **Listar períodos disponíveis (para checar se saiu mês novo):**
   ```
   GET https://servicodados.ibge.gov.br/api/v3/agregados/7060/periodos
   ```
   Retorna array JSON ordenado, ex.: `[{ "id": "202001", "literals": ["janeiro 2020"], ... }, ..., { "id": "202611", "literals": ["novembro 2026"] }]`.

2. **Buscar variações mensais (variável `63`) para os últimos `N` meses de uma localidade e lista de categorias:**
   ```
   GET https://servicodados.ibge.gov.br/api/v3/agregados/7060/periodos/{PERIODOS}/variaveis/63?localidades={LOCALIDADE}&classificacao=315[{CATEGORIAS}]
   ```
   - `{PERIODOS}`: `-12` (últimos 12 meses), `-24` (últimos 24 meses) ou lista separada por pipe (`202609|202610|202611`).
   - `{LOCALIDADE}`:
     - Brasil: `N1[all]`
     - Região Metropolitana (ex. São Paulo): `N7[3501]`
     - Município coberto (ex. Brasília): `N6[5300108]`
   - `{CATEGORIAS}`: lista de códigos `c315` separados por vírgula. **Sempre incluir `7169` (Índice geral)** para obter o IPCA oficial daquela localidade na mesma chamada!
   - **Exemplo real completo:**
     ```
     https://servicodados.ibge.gov.br/api/v3/agregados/7060/periodos/-12/variaveis/63?localidades=N7[3501]&classificacao=315[7169,7173,12222,7448,7485,7657]
     ```

3. **Buscar IPCA oficial geral (Brasil `N1[all]` + Localidade do usuário) com variáveis `63|69|2265`:**
   ```
   GET https://servicodados.ibge.gov.br/api/v3/agregados/7060/periodos/-12/variaveis/63|69|2265?localidades=N1[all]|{LOCALIDADE}&classificacao=315[7169]
   ```

#### Formato da Resposta JSON da API v3 de Agregados

```json
[
  {
    "id": "63",
    "variavel": "IPCA - Variação mensal",
    "unidade": "%",
    "resultados": [
      {
        "classificacoes": [
          {
            "id": "315",
            "nome": "Geral, grupo, subgrupo, item e subitem",
            "categoria": {
              "7169": "Índice geral"
            }
          }
        ],
        "series": [
          {
            "localidade": {
              "id": "3501",
              "nivel": {
                "id": "N7",
                "nome": "Região Metropolitana"
              },
              "nome": "São Paulo - SP"
            },
            "serie": {
              "202610": "0.14",
              "202611": "0.22"
            }
          }
        ]
      }
    ]
  }
]
```

#### Regra Obrigatória de Parsing de Valores Especiais do IBGE

A propriedade `serie[periodo]` sempre chega como `string`. A função `parseIbgeNumericValue(raw: string | null | undefined): number | null` **DEVE** seguir estritamente esta tabela:

| Valor Bruto | Retorno | Significado IBGE |
| :---: | :---: | :--- |
| `"-"` | `0` | Zero numérico exato (não resultante de arredondamento) |
| `".."` | `null` | Não se aplica (ex.: metrô em cidade sem metrô) |
| `"..."` | `null` | Dado não disponível |
| `"X"` | `null` | Dado inibido para evitar identificação |
| `""`, `null`, `undefined` | `null` | Ausente |
| string numérica (ex. `"-0.32"`, `"1.70"`) | `Number(raw)` | Variação percentual válida |

> **Regra de ouro:** NUNCA converter `".."`, `"..."` ou `"X"` em `0`. Itens com valor `null` em um mês devem ser excluídos do cálculo naquele mês com renormalização proporcional dos pesos dos itens disponíveis (ver `docs/CALCULATION_SPEC.md`).

---

### 1.2. API de Localidades do IBGE (Estados e Municípios)

Usada para o usuário selecionar qualquer um dos **27 estados** e **5.570 municípios** do Brasil:

1. **Listar UFs (fallback embutido offline no app):**
   ```
   GET https://servicodados.ibge.gov.br/api/v1/localidades/estados?orderBy=nome
   ```
2. **Listar Municípios de uma UF:**
   ```
   GET https://servicodados.ibge.gov.br/api/v1/localidades/estados/{UF_SIGLA}/municipios?orderBy=nome
   ```
   Exemplo: `GET https://servicodados.ibge.gov.br/api/v1/localidades/estados/SP/municipios?orderBy=nome`
   Resposta simplificada por item:
   ```json
   {
     "id": 3550308,
     "nome": "São Paulo"
   }
   ```
   **Cache obrigatório:** Ao buscar os municípios de uma UF, salvar no SQLite (`municipalities_cache`) para que a seleção funcione instantaneamente offline em acessos futuros. Adicionalmente, o app embarca um JSON leve (`src/data/brazilStates.ts`) com todas as 27 UFs e as capitais + principais cidades para funcionamento 100% offline mesmo no primeiro uso sem internet.

---

## 2. Cobertura Geográfica Oficial do IPCA (16 Áreas + Brasil)

O IBGE calcula o IPCA oficialmente para o **Brasil (`N1`)** e para **16 áreas geográficas** (10 Regiões Metropolitanas `N7` + 6 Municípios `N6`).

### 2.1. Tabela Oficial das 16 Áreas + Brasil

| UF | Estado | Nível IBGE | Código IBGE | Parâmetro `localidades` | Nome de Exibição | Código Capital (`N6`) |
| :---: | :--- | :---: | :---: | :--- | :--- | :---: |
| `BR` | Brasil (Média Nacional) | `N1` | `1` | `N1[all]` | Brasil (Média Nacional) | — |
| `PA` | Pará | `N7` | `1501` | `N7[1501]` | RM Belém - PA | `1501402` |
| `CE` | Ceará | `N7` | `2301` | `N7[2301]` | RM Fortaleza - CE | `2304400` |
| `PE` | Pernambuco | `N7` | `2601` | `N7[2601]` | RM Recife - PE | `2611606` |
| `BA` | Bahia | `N7` | `2901` | `N7[2901]` | RM Salvador - BA | `2927408` |
| `MG` | Minas Gerais | `N7` | `3101` | `N7[3101]` | RM Belo Horizonte - MG | `3106200` |
| `ES` | Espírito Santo | `N7` | `3201` | `N7[3201]` | RM Grande Vitória - ES | `3205309` |
| `RJ` | Rio de Janeiro | `N7` | `3301` | `N7[3301]` | RM Rio de Janeiro - RJ | `3304557` |
| `SP` | São Paulo | `N7` | `3501` | `N7[3501]` | RM São Paulo - SP | `3550308` |
| `PR` | Paraná | `N7` | `4101` | `N7[4101]` | RM Curitiba - PR | `4106902` |
| `RS` | Rio Grande do Sul | `N7` | `4301` | `N7[4301]` | RM Porto Alegre - RS | `4314902` |
| `AC` | Acre | `N6` | `1200401` | `N6[1200401]` | Rio Branco - AC | `1200401` |
| `MA` | Maranhão | `N6` | `2111300` | `N6[2111300]` | São Luís - MA | `2111300` |
| `SE` | Sergipe | `N6` | `2800308` | `N6[2800308]` | Aracaju - SE | `2800308` |
| `MS` | Mato Grosso do Sul | `N6` | `5002704` | `N6[5002704]` | Campo Grande - MS | `5002704` |
| `GO` | Goiás | `N6` | `5208707` | `N6[5208707]` | Goiânia - GO | `5208707` |
| `DF` | Distrito Federal | `N6` | `5300108` | `N6[5300108]` | Brasília - DF | `5300108` |

### 2.2. Estados sem Coleta Regional Própria no IBGE (11 UFs)

`AL`, `AM`, `AP`, `MT`, `PB`, `PI`, `RN`, `RO`, `RR`, `SC`, `TO`.

### 2.3. Regra Determinística `resolveIpcaLocality(uf, cityCode, preferNationalFallback)`

1. Se `preferNationalFallback === true`: retorna `{ level: 'N1', code: '1', queryParam: 'N1[all]', matchType: 'national_manual', label: 'Brasil (Média Nacional)' }`.
2. Se `uf` está nas **10 UFs com RM (`N7`)**:
   - Se `cityCode === capitalCode` (ou está na lista de municípios daquela RM): `matchType = 'exact'`, usa `N7[XX01]`.
   - Caso contrário (interior da UF): `matchType = 'state_proxy'`, usa `N7[XX01]` e exibe aviso transparente na UI: *"Referência IBGE: RM {Capital} ({UF}) — região oficial mais próxima da sua cidade"*.
3. Se `uf` está nas **6 UFs com Município (`N6`)**:
   - Se `cityCode === capitalCode`: `matchType = 'exact'`, usa `N6[capitalCode]`.
   - Caso contrário (interior da UF): `matchType = 'state_proxy'`, usa `N6[capitalCode]` com aviso transparente.
4. Se `uf` está nas **11 UFs sem coleta própria**:
   - `matchType = 'national_fallback'`, usa `N1[all]` e exibe aviso transparente: *"O IBGE não publica IPCA exclusivo para {UF}. Usamos a média nacional (Brasil) como referência — você pode lançar seus preços locais para maior precisão."*

> **Fallback de item ausente na localidade:** Se um subitem específico (ex.: `7635` Metrô ou `7483` Gás encanado) retornar `null` (`".."`) na localidade do usuário (ex.: Campo Grande não tem metrô), o app **não substitui por 0%** e **não quebra**. Opcionalmente na v1.1 podemos oferecer fallback para Brasil; no MVP (v1.0), o item sem dado naquela localidade é ignorado no cálculo daquele mês (com renormalização dos pesos dos demais itens) e marcado com badge `"Sem dado IBGE na região — lance seu preço"`.

---

## 3. Grupos Oficiais do IPCA (Classificação `c315` — Nível 1)

| Grupo ID | Código `c315` | Nome Oficial | Cor Sugerida (Token) | Ícone (`lucide-react-native` / `@expo/vector-icons`) |
| :---: | :---: | :--- | :---: | :--- |
| `1` | `7170` | Alimentação e bebidas | `#16A34A` | `Utensils` |
| `2` | `7445` | Habitação | `#2563EB` | `Home` |
| `3` | `7486` | Artigos de residência | `#0891B2` | `Armchair` |
| `4` | `7558` | Vestuário | `#9333EA` | `Shirt` |
| `5` | `7625` | Transportes | `#EA580C` | `Car` |
| `6` | `7660` | Saúde e cuidados pessoais | `#DC2626` | `HeartPulse` |
| `7` | `7712` | Despesas pessoais | `#D97706` | `Sparkles` |
| `8` | `7766` | Educação | `#4F46E5` | `GraduationCap` |
| `9` | `7786` | Comunicação | `#0D9488` | `Wifi` |
| `0` | `7169` | Índice Geral (referência) | `#334155` | `TrendingUp` |

---

## 4. Catálogo Curado de 72 Itens Reais do Dia a Dia (Códigos `c315` Verificados)

Todos os 72 códigos abaixo foram validados na **Tabela 7060 (classificação `315`)** do IBGE. Este catálogo supera o requisito mínimo de 50 itens e cobre todos os 9 grupos oficiais.

Campos de cada item em `src/data/ipcaCatalog.ts`:
- `id`: slug único estável (ex.: `'arroz'`)
- `ibgeCode`: string numérica do código `c315` (ex.: `'7173'`)
- `ibgeOfficialName`: nome oficial IBGE (para auditoria)
- `displayName`: nome amigável exibido ao usuário
- `groupId`: `1` a `9`
- `defaultUnit`: unidade sugerida ao lançar preço próprio (ex.: `'5 kg'`, `'Litro'`, `'Mensal'`, `'Unidade'`)
- `tags`: palavras-chave de busca (sem acentos também tratados na busca)
- `starterProfiles`: perfis de cesta sugerida no onboarding (`'basico'`, `'motorista'`, `'transporte_publico'`, `'familia'`, `'pet'`)

### Grupo 1 — Alimentação e bebidas (`7170`) — 27 itens

| # | `id` | `ibgeCode` (`c315`) | `displayName` | `ibgeOfficialName` | `defaultUnit` |
| :-: | :--- | :---: | :--- | :--- | :--- |
| 1 | `arroz` | `7173` | Arroz | 1101002.Arroz | Pacote 5 kg |
| 2 | `feijao_carioca` | `12222` | Feijão carioca | 1101073.Feijão - carioca (rajado) | Pacote 1 kg |
| 3 | `feijao_preto` | `7176` | Feijão preto | 1101052.Feijão - preto | Pacote 1 kg |
| 4 | `macarrao` | `7187` | Macarrão | 1102006.Macarrão | Pacote 500 g |
| 5 | `farinha_trigo` | `7191` | Farinha de trigo | 1102012.Farinha de trigo | Pacote 1 kg |
| 6 | `batata_inglesa` | `7202` | Batata | 1103003.Batata-inglesa | kg |
| 7 | `tomate` | `7212` | Tomate | 1103028.Tomate | kg |
| 8 | `cebola` | `7215` | Cebola | 1103043.Cebola | kg |
| 9 | `banana_prata` | `7260` | Banana prata | 1106008.Banana - prata | kg |
| 10 | `maca` | `7266` | Maçã | 1106017.Maçã | kg |
| 11 | `contrafile` | `7291` | Carne bovina (Contrafilé) | 1107084.Contrafilé | kg |
| 12 | `patinho` | `7295` | Carne bovina (Patinho) | 1107089.Patinho | kg |
| 13 | `carne_porco` | `7287` | Carne suína | 1107018.Carne de porco | kg |
| 14 | `frango_pedacos` | `107618` | Frango (peito/cortes) | 1110010.Frango em pedaços | kg |
| 15 | `ovos` | `7355` | Ovos de galinha | 1110044.Ovo de galinha | Dúzia / bandeja |
| 16 | `leite_longa_vida` | `12393` | Leite integral/longa vida | 1111004.Leite longa vida | Litro |
| 17 | `queijo` | `107619` | Queijo (mussarela/prato) | 1111011.Queijo | kg |
| 18 | `manteiga` | `7367` | Manteiga | 1111031.Manteiga | Pote 200 g |
| 19 | `pao_frances` | `7375` | Pão francês | 1112015.Pão francês | kg |
| 20 | `oleo_soja` | `7385` | Óleo de soja | 1113013.Óleo de soja | Garrafa 900 ml |
| 21 | `azeite_oliva` | `7386` | Azeite de oliva | 1113014.Azeite de oliva | Vidro 500 ml |
| 22 | `cafe_moido` | `7392` | Café moído | 1114022.Café moído | Pacote 500 g |
| 23 | `acucar_refinado` | `7220` | Açúcar refinado | 1104003.Açúcar refinado | Pacote 1 kg |
| 24 | `refrigerante_agua` | `107621` | Refrigerante e água mineral | 1114083.Refrigerante e água mineral | Garrafa 2 L |
| 25 | `cerveja_casa` | `7396` | Cerveja (mercado) | 1114084.Cerveja | Lata / fardo |
| 26 | `refeicao_fora` | `7434` | Refeição fora de casa | 1201001.Refeição | Refeição |
| 27 | `lanche_fora` | `7435` | Lanche / delivery | 1201003.Lanche | Pedido |

### Grupo 2 — Habitação (`7445`) — 8 itens

| # | `id` | `ibgeCode` (`c315`) | `displayName` | `ibgeOfficialName` | `defaultUnit` |
| :-: | :--- | :---: | :--- | :--- | :--- |
| 28 | `aluguel` | `7448` | Aluguel residencial | 2101001.Aluguel residencial | Mensal |
| 29 | `condominio` | `7449` | Condomínio | 2101002.Condomínio | Mensal |
| 30 | `agua_esgoto` | `7451` | Conta de água e esgoto | 2101004.Taxa de água e esgoto | Mensal |
| 31 | `energia_eletrica` | `7485` | Conta de luz (energia) | 2202003.Energia elétrica residencial | Mensal |
| 32 | `gas_botijao` | `7482` | Gás de botijão (13 kg) | 2201004.Gás de botijão | Botijão 13 kg |
| 33 | `gas_encanado` | `7483` | Gás encanado | 2201005.Gás encanado | Mensal |
| 34 | `detergente` | `7465` | Detergente | 2104008.Detergente | Frasco 500 ml |
| 35 | `sabao_po` | `7466` | Sabão em pó | 2104009.Sabão em pó | Caixa 1,6 kg |

### Grupo 3 — Artigos de residência (`7486`) — 3 itens

| # | `id` | `ibgeCode` (`c315`) | `displayName` | `ibgeOfficialName` | `defaultUnit` |
| :-: | :--- | :---: | :--- | :--- | :--- |
| 36 | `roupa_cama` | `7518` | Roupa de cama | 3103001.Roupa de cama | Jogo |
| 37 | `eletrodomesticos` | `7523` | Eletrodomésticos (geladeira) | 3201001.Refrigerador | Unidade |
| 38 | `conserto_celular` | `47642` | Conserto de celular | 3301088.Conserto de aparelho celular | Serviço |

### Grupo 4 — Vestuário (`7558`) — 4 itens

| # | `id` | `ibgeCode` (`c315`) | `displayName` | `ibgeOfficialName` | `defaultUnit` |
| :-: | :--- | :---: | :--- | :--- | :--- |
| 39 | `roupa_masculina` | `107649` | Camisa / camiseta masculina | 4101009.Camisa/camiseta masculina | Peça |
| 40 | `roupa_feminina` | `7577` | Blusa / roupa feminina | 4102008.Blusa | Peça |
| 41 | `roupa_infantil` | `107650` | Roupa infantil | 4103011.Camisa/camiseta infantil | Peça |
| 42 | `tenis` | `7614` | Tênis / calçados | 4201063.Tênis | Par |

### Grupo 5 — Transportes (`7625`) — 10 itens

| # | `id` | `ibgeCode` (`c315`) | `displayName` | `ibgeOfficialName` | `defaultUnit` |
| :-: | :--- | :---: | :--- | :--- | :--- |
| 43 | `gasolina` | `7657` | Gasolina | 5104001.Gasolina | Litro |
| 44 | `etanol` | `7658` | Etanol | 5104002.Etanol | Litro |
| 45 | `onibus_urbano` | `7628` | Ônibus urbano | 5101001.Ônibus urbano | Passagem |
| 46 | `metro` | `7635` | Metrô | 5101011.Metrô | Passagem |
| 47 | `transporte_app` | `47649` | Transporte por app (Uber/99) | 5101051.Transporte por aplicativo | Corrida média |
| 48 | `seguro_veiculo` | `7643` | Seguro do carro | 5102005.Seguro voluntário de veículo | Mensal |
| 49 | `manutencao_carro` | `7647` | Mecânico / manutenção carro | 5102011.Conserto de automóvel | Serviço |
| 50 | `estacionamento` | `7648` | Estacionamento | 5102013.Estacionamento | Mensal / hora |
| 51 | `pedagio` | `7649` | Pedágio | 5102015.Pedágio | Tarifa |
| 52 | `passagem_aerea` | `7634` | Passagem aérea | 5101010.Passagem aérea | Trecho |

### Grupo 6 — Saúde e cuidados pessoais (`7660`) — 8 itens

| # | `id` | `ibgeCode` (`c315`) | `displayName` | `ibgeOfficialName` | `defaultUnit` |
| :-: | :--- | :---: | :--- | :--- | :--- |
| 53 | `plano_saude` | `7696` | Plano de saúde | 6203001.Plano de saúde | Mensal |
| 54 | `remedios` | `7662` | Remédios / farmácia | 6101.Produtos farmacêuticos | Compra mensal |
| 55 | `consulta_medica` | `7685` | Consulta médica | 6201002.Médico | Consulta |
| 56 | `dentista` | `7686` | Dentista | 6201003.Dentista | Consulta |
| 57 | `produto_cabelo` | `7699` | Shampoo / cuidados cabelo | 6301001.Produto para cabelo | Frasco |
| 58 | `higiene_bucal` | `107661` | Pasta de dente / higiene bucal | 6301007.Produto para higiene bucal | Unidade |
| 59 | `papel_higienico` | `7710` | Papel higiênico | 6301017.Papel higiênico | Pacote 12 rolos |
| 60 | `fralda_descartavel` | `12420` | Fralda descartável | 6301002.Fralda descartável | Pacote |

### Grupo 7 — Despesas pessoais (`7712`) — 5 itens

| # | `id` | `ibgeCode` (`c315`) | `displayName` | `ibgeOfficialName` | `defaultUnit` |
| :-: | :--- | :---: | :--- | :--- | :--- |
| 61 | `cabeleireiro_barbeiro` | `47654` | Cabeleireiro / barbeiro | 7101011.Cabeleireiro e barbeiro | Corte |
| 62 | `racao_pet` | `107666` | Ração para pets | 7201020.Alimento para animais | Saco / mês |
| 63 | `veterinario` | `47657` | Veterinário / clínica pet | 7201015.Tratamento de animais (clínica) | Consulta |
| 64 | `cinema_shows` | `47662` | Cinema, teatro e shows | 7201266.Cinema, teatro e concertos | Ingresso |
| 65 | `diarista_domestico` | `7720` | Diarista / serviço doméstico | 7101010.Empregado doméstico | Diária / mês |

### Grupo 8 — Educação (`7766`) — 4 itens

| # | `id` | `ibgeCode` (`c315`) | `displayName` | `ibgeOfficialName` | `defaultUnit` |
| :-: | :--- | :---: | :--- | :--- | :--- |
| 66 | `escola_fundamental` | `107671` | Mensalidade escolar | 8101003.Ensino fundamental | Mensal |
| 67 | `faculdade` | `107673` | Faculdade / graduação | 8101005.Ensino superior | Mensal |
| 68 | `curso_idiomas` | `107681` | Curso de idiomas | 8104003.Curso de idioma | Mensal |
| 69 | `academia` | `12428` | Academia / atividade física | 8104006.Atividades físicas | Mensal |

### Grupo 9 — Comunicação (`7786`) — 3 itens

| # | `id` | `ibgeCode` (`c315`) | `displayName` | `ibgeOfficialName` | `defaultUnit` |
| :-: | :--- | :---: | :--- | :--- | :--- |
| 70 | `internet_residencial` | `107688` | Internet banda larga | 9101018.Acesso à internet | Mensal |
| 71 | `plano_celular` | `47669` | Plano de celular | 9101008.Plano de telefonia móvel | Mensal |
| 72 | `streaming` | `47671` | Streaming (vídeo/música) | 9101115.Serviços de streaming | Mensal |

---

## 5. Perfis Pré-prontos de Onboarding (Opcional para Agilizar a Montagem)

Para evitar a "síndrome da tela em branco" ao abrir o app pela primeira vez, o onboarding oferece perfis rápidos que pré-marcam um conjunto inicial de itens (que o usuário pode adicionar/remover livremente):

- **Essencial (15 itens):** `arroz`, `feijao_carioca`, `frango_pedacos`, `ovos`, `leite_longa_vida`, `pao_frances`, `cafe_moido`, `energia_eletrica`, `agua_esgoto`, `gas_botijao`, `detergente`, `papel_higienico`, `remedios`, `internet_residencial`, `plano_celular`.
- **+ Quem dirige (+5 itens):** `gasolina`, `etanol`, `seguro_veiculo`, `manutencao_carro`, `estacionamento`.
- **+ Transporte público / app (+3 itens):** `onibus_urbano`, `metro`, `transporte_app`.
- **+ Mora de aluguel (+2 itens):** `aluguel`, `condominio`.
- **+ Tem pet (+2 itens):** `racao_pet`, `veterinario`.
- **+ Família com crianças (+3 itens):** `fralda_descartavel`, `escola_fundamental`, `roupa_infantil`.
