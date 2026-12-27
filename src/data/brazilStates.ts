import type { BrazilState, Municipality } from '@/types/domain';

export interface OfflineCitySeed {
  ibgeCode: string;
  name: string;
}

export const BRAZIL_STATES: readonly BrazilState[] = [
  {
    sigla: 'AC',
    nome: 'Acre',
    ibgeUfCode: '12',
    capitalName: 'Rio Branco',
    capitalIbgeCode: '1200401',
    ipcaArea: { level: 'N6', code: '1200401', label: 'Rio Branco - AC' },
  },
  {
    sigla: 'AL',
    nome: 'Alagoas',
    ibgeUfCode: '27',
    capitalName: 'Maceió',
    capitalIbgeCode: '2704302',
  },
  {
    sigla: 'AP',
    nome: 'Amapá',
    ibgeUfCode: '16',
    capitalName: 'Macapá',
    capitalIbgeCode: '1600303',
  },
  {
    sigla: 'AM',
    nome: 'Amazonas',
    ibgeUfCode: '13',
    capitalName: 'Manaus',
    capitalIbgeCode: '1302603',
  },
  {
    sigla: 'BA',
    nome: 'Bahia',
    ibgeUfCode: '29',
    capitalName: 'Salvador',
    capitalIbgeCode: '2927408',
    ipcaArea: { level: 'N7', code: '2901', label: 'RM Salvador - BA' },
  },
  {
    sigla: 'CE',
    nome: 'Ceará',
    ibgeUfCode: '23',
    capitalName: 'Fortaleza',
    capitalIbgeCode: '2304400',
    ipcaArea: { level: 'N7', code: '2301', label: 'RM Fortaleza - CE' },
  },
  {
    sigla: 'DF',
    nome: 'Distrito Federal',
    ibgeUfCode: '53',
    capitalName: 'Brasília',
    capitalIbgeCode: '5300108',
    ipcaArea: { level: 'N6', code: '5300108', label: 'Brasília - DF' },
  },
  {
    sigla: 'ES',
    nome: 'Espírito Santo',
    ibgeUfCode: '32',
    capitalName: 'Vitória',
    capitalIbgeCode: '3205309',
    ipcaArea: { level: 'N7', code: '3201', label: 'RM Grande Vitória - ES' },
  },
  {
    sigla: 'GO',
    nome: 'Goiás',
    ibgeUfCode: '52',
    capitalName: 'Goiânia',
    capitalIbgeCode: '5208707',
    ipcaArea: { level: 'N6', code: '5208707', label: 'Goiânia - GO' },
  },
  {
    sigla: 'MA',
    nome: 'Maranhão',
    ibgeUfCode: '21',
    capitalName: 'São Luís',
    capitalIbgeCode: '2111300',
    ipcaArea: { level: 'N6', code: '2111300', label: 'São Luís - MA' },
  },
  {
    sigla: 'MT',
    nome: 'Mato Grosso',
    ibgeUfCode: '51',
    capitalName: 'Cuiabá',
    capitalIbgeCode: '5103403',
  },
  {
    sigla: 'MS',
    nome: 'Mato Grosso do Sul',
    ibgeUfCode: '50',
    capitalName: 'Campo Grande',
    capitalIbgeCode: '5002704',
    ipcaArea: { level: 'N6', code: '5002704', label: 'Campo Grande - MS' },
  },
  {
    sigla: 'MG',
    nome: 'Minas Gerais',
    ibgeUfCode: '31',
    capitalName: 'Belo Horizonte',
    capitalIbgeCode: '3106200',
    ipcaArea: { level: 'N7', code: '3101', label: 'RM Belo Horizonte - MG' },
  },
  {
    sigla: 'PA',
    nome: 'Pará',
    ibgeUfCode: '15',
    capitalName: 'Belém',
    capitalIbgeCode: '1501402',
    ipcaArea: { level: 'N7', code: '1501', label: 'RM Belém - PA' },
  },
  {
    sigla: 'PB',
    nome: 'Paraíba',
    ibgeUfCode: '25',
    capitalName: 'João Pessoa',
    capitalIbgeCode: '2507507',
  },
  {
    sigla: 'PR',
    nome: 'Paraná',
    ibgeUfCode: '41',
    capitalName: 'Curitiba',
    capitalIbgeCode: '4106902',
    ipcaArea: { level: 'N7', code: '4101', label: 'RM Curitiba - PR' },
  },
  {
    sigla: 'PE',
    nome: 'Pernambuco',
    ibgeUfCode: '26',
    capitalName: 'Recife',
    capitalIbgeCode: '2611606',
    ipcaArea: { level: 'N7', code: '2601', label: 'RM Recife - PE' },
  },
  {
    sigla: 'PI',
    nome: 'Piauí',
    ibgeUfCode: '22',
    capitalName: 'Teresina',
    capitalIbgeCode: '2211001',
  },
  {
    sigla: 'RJ',
    nome: 'Rio de Janeiro',
    ibgeUfCode: '33',
    capitalName: 'Rio de Janeiro',
    capitalIbgeCode: '3304557',
    ipcaArea: { level: 'N7', code: '3301', label: 'RM Rio de Janeiro - RJ' },
  },
  {
    sigla: 'RN',
    nome: 'Rio Grande do Norte',
    ibgeUfCode: '24',
    capitalName: 'Natal',
    capitalIbgeCode: '2408102',
  },
  {
    sigla: 'RS',
    nome: 'Rio Grande do Sul',
    ibgeUfCode: '43',
    capitalName: 'Porto Alegre',
    capitalIbgeCode: '4314902',
    ipcaArea: { level: 'N7', code: '4301', label: 'RM Porto Alegre - RS' },
  },
  {
    sigla: 'RO',
    nome: 'Rondônia',
    ibgeUfCode: '11',
    capitalName: 'Porto Velho',
    capitalIbgeCode: '1100205',
  },
  {
    sigla: 'RR',
    nome: 'Roraima',
    ibgeUfCode: '14',
    capitalName: 'Boa Vista',
    capitalIbgeCode: '1400100',
  },
  {
    sigla: 'SC',
    nome: 'Santa Catarina',
    ibgeUfCode: '42',
    capitalName: 'Florianópolis',
    capitalIbgeCode: '4205407',
  },
  {
    sigla: 'SE',
    nome: 'Sergipe',
    ibgeUfCode: '28',
    capitalName: 'Aracaju',
    capitalIbgeCode: '2800308',
    ipcaArea: { level: 'N6', code: '2800308', label: 'Aracaju - SE' },
  },
  {
    sigla: 'SP',
    nome: 'São Paulo',
    ibgeUfCode: '35',
    capitalName: 'São Paulo',
    capitalIbgeCode: '3550308',
    ipcaArea: { level: 'N7', code: '3501', label: 'RM São Paulo - SP' },
  },
  {
    sigla: 'TO',
    nome: 'Tocantins',
    ibgeUfCode: '17',
    capitalName: 'Palmas',
    capitalIbgeCode: '1721000',
  },
];

const EXTRA_FALLBACK_CITIES: Readonly<Record<string, readonly OfflineCitySeed[]>> = {
  BA: [{ ibgeCode: '2910800', name: 'Feira de Santana' }],
  CE: [{ ibgeCode: '2303709', name: 'Caucaia' }],
  ES: [{ ibgeCode: '3205200', name: 'Vila Velha' }],
  GO: [{ ibgeCode: '5201405', name: 'Aparecida de Goiânia' }],
  MG: [
    { ibgeCode: '3118601', name: 'Contagem' },
    { ibgeCode: '3170206', name: 'Uberlândia' },
  ],
  PA: [{ ibgeCode: '1500800', name: 'Ananindeua' }],
  PE: [{ ibgeCode: '2607901', name: 'Jaboatão dos Guararapes' }],
  PR: [
    { ibgeCode: '4113700', name: 'Londrina' },
    { ibgeCode: '4115200', name: 'Maringá' },
  ],
  RJ: [
    { ibgeCode: '3303302', name: 'Niterói' },
    { ibgeCode: '3304904', name: 'São Gonçalo' },
  ],
  RS: [
    { ibgeCode: '4305108', name: 'Caxias do Sul' },
    { ibgeCode: '4304606', name: 'Canoas' },
  ],
  SC: [
    { ibgeCode: '4209102', name: 'Joinville' },
    { ibgeCode: '4202404', name: 'Blumenau' },
  ],
  SP: [
    { ibgeCode: '3509502', name: 'Campinas' },
    { ibgeCode: '3518800', name: 'Guarulhos' },
    { ibgeCode: '3548500', name: 'Santos' },
  ],
};

function normalizeCityName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export const OFFLINE_FALLBACK_CITIES_BY_UF: Readonly<Record<string, readonly Municipality[]>> =
  BRAZIL_STATES.reduce<Record<string, Municipality[]>>((acc, state) => {
    const seeds: OfflineCitySeed[] = [
      { ibgeCode: state.capitalIbgeCode, name: state.capitalName },
      ...(EXTRA_FALLBACK_CITIES[state.sigla] ?? []),
    ];

    acc[state.sigla] = seeds
      .map((city) => ({
        ibgeCode: city.ibgeCode,
        ufSigla: state.sigla,
        name: city.name,
        nameNormalized: normalizeCityName(city.name),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));

    return acc;
  }, {});

export function getBrazilStateBySigla(ufSigla: string): BrazilState | undefined {
  const normalized = ufSigla.trim().toUpperCase();
  return BRAZIL_STATES.find((state) => state.sigla === normalized);
}
