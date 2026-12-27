import type { StarterProfile, StarterProfileId } from '@/types/domain';

export const STARTER_PROFILES: readonly StarterProfile[] = [
  {
    id: 'essencial',
    label: 'Essencial',
    description: 'Itens básicos do dia a dia (mercado, contas fixas e comunicação)',
    defaultSelected: true,
    itemIds: [
      'arroz',
      'feijao_carioca',
      'frango_pedacos',
      'ovos',
      'leite_longa_vida',
      'pao_frances',
      'cafe_moido',
      'energia_eletrica',
      'agua_esgoto',
      'gas_botijao',
      'detergente',
      'papel_higienico',
      'remedios',
      'internet_residencial',
      'plano_celular',
    ],
  },
  {
    id: 'motorista',
    label: 'Dirijo carro',
    description: 'Combustível, seguro, manutenção e estacionamento',
    defaultSelected: false,
    itemIds: [
      'gasolina',
      'etanol',
      'seguro_veiculo',
      'manutencao_carro',
      'estacionamento',
    ],
  },
  {
    id: 'transporte_publico',
    label: 'Transporte público / app',
    description: 'Ônibus urbano, metrô e corridas por aplicativo',
    defaultSelected: false,
    itemIds: ['onibus_urbano', 'metro', 'transporte_app'],
  },
  {
    id: 'aluguel',
    label: 'Moro de aluguel',
    description: 'Aluguel residencial e taxa de condomínio',
    defaultSelected: false,
    itemIds: ['aluguel', 'condominio'],
  },
  {
    id: 'pet',
    label: 'Tenho pet',
    description: 'Ração e consultas veterinárias',
    defaultSelected: false,
    itemIds: ['racao_pet', 'veterinario'],
  },
  {
    id: 'familia_criancas',
    label: 'Família com crianças',
    description: 'Fraldas, mensalidade escolar e vestuário infantil',
    defaultSelected: false,
    itemIds: ['fralda_descartavel', 'escola_fundamental', 'roupa_infantil'],
  },
];

export function getStarterProfileById(
  id: StarterProfileId,
): StarterProfile | undefined {
  return STARTER_PROFILES.find((profile) => profile.id === id);
}

export function getItemIdsForStarterProfiles(
  profileIds: readonly StarterProfileId[],
): string[] {
  const selected = new Set<string>();
  for (const profileId of profileIds) {
    const profile = getStarterProfileById(profileId);
    if (!profile) continue;
    for (const itemId of profile.itemIds) {
      selected.add(itemId);
    }
  }
  return Array.from(selected);
}
