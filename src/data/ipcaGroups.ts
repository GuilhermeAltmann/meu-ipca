import type { IpcaGroup, IpcaGroupId } from '@/types/domain';

export const IPCA_GENERAL_CODE = '7169';

export const IPCA_GROUPS: readonly IpcaGroup[] = [
  {
    id: 1,
    ibgeCode: '7170',
    name: 'Alimentação e bebidas',
    shortName: 'Alimentação',
    color: '#16A34A',
    iconName: 'Utensils',
  },
  {
    id: 2,
    ibgeCode: '7445',
    name: 'Habitação',
    shortName: 'Habitação',
    color: '#2563EB',
    iconName: 'Home',
  },
  {
    id: 3,
    ibgeCode: '7486',
    name: 'Artigos de residência',
    shortName: 'Residência',
    color: '#0891B2',
    iconName: 'Armchair',
  },
  {
    id: 4,
    ibgeCode: '7558',
    name: 'Vestuário',
    shortName: 'Vestuário',
    color: '#9333EA',
    iconName: 'Shirt',
  },
  {
    id: 5,
    ibgeCode: '7625',
    name: 'Transportes',
    shortName: 'Transportes',
    color: '#EA580C',
    iconName: 'Car',
  },
  {
    id: 6,
    ibgeCode: '7660',
    name: 'Saúde e cuidados pessoais',
    shortName: 'Saúde',
    color: '#DC2626',
    iconName: 'HeartPulse',
  },
  {
    id: 7,
    ibgeCode: '7712',
    name: 'Despesas pessoais',
    shortName: 'Pessoais',
    color: '#D97706',
    iconName: 'Sparkles',
  },
  {
    id: 8,
    ibgeCode: '7766',
    name: 'Educação',
    shortName: 'Educação',
    color: '#4F46E5',
    iconName: 'GraduationCap',
  },
  {
    id: 9,
    ibgeCode: '7786',
    name: 'Comunicação',
    shortName: 'Comunicação',
    color: '#0D9488',
    iconName: 'Wifi',
  },
];

const GROUP_BY_ID: Readonly<Record<IpcaGroupId, IpcaGroup>> = {
  1: IPCA_GROUPS[0]!,
  2: IPCA_GROUPS[1]!,
  3: IPCA_GROUPS[2]!,
  4: IPCA_GROUPS[3]!,
  5: IPCA_GROUPS[4]!,
  6: IPCA_GROUPS[5]!,
  7: IPCA_GROUPS[6]!,
  8: IPCA_GROUPS[7]!,
  9: IPCA_GROUPS[8]!,
};

export function getIpcaGroupById(groupId: IpcaGroupId): IpcaGroup {
  return GROUP_BY_ID[groupId];
}
