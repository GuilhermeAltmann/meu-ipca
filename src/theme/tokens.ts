import type { TextStyle } from 'react-native';

export const colors = {
  // Superfícies (Tema Claro padrão)
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceMuted: '#F1F5F9',
  border: '#E2E8F0',

  // Textos
  textPrimary: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',

  // Marca
  primary: '#1E40AF',
  primaryLight: '#DBEAFE',
  accent: '#0D9488',

  // Semântica de Inflação: subida (+) = vermelho, queda (-) = verde
  inflationUp: '#DC2626',
  inflationUpBg: '#FEE2E2',
  inflationDown: '#16A34A',
  inflationDownBg: '#DCFCE7',
  inflationNeutral: '#64748B',
  inflationNeutralBg: '#F1F5F9',

  // Alertas
  warning: '#D97706',
  warningBg: '#FEF3C7',

  // Utilitários
  white: '#FFFFFF',
  black: '#000000',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 9999,
} as const;

export const typography: Record<
  'hero' | 'h1' | 'h2' | 'h3' | 'body' | 'bodyBold' | 'caption' | 'label' | 'numeric',
  TextStyle
> = {
  hero: {
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '700',
    color: colors.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  h1: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  h2: {
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  h3: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  body: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '400',
    color: colors.textPrimary,
  },
  bodyBold: {
    fontSize: 15,
    lineHeight: 21,
    fontWeight: '600',
    color: colors.textPrimary,
  },
  caption: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '400',
    color: colors.textSecondary,
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600',
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  numeric: {
    fontVariant: ['tabular-nums'],
  },
};
