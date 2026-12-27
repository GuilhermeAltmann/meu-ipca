import { getDatabase } from '@/db/client';
import type {
  IbgeLocalityLevel,
  LocalityMatchType,
  UserProfile,
  WeightMode,
} from '@/types/domain';

interface UserProfileRow {
  id: number;
  uf_sigla: string;
  uf_nome: string;
  city_ibge_code: string;
  city_name: string;
  ibge_locality_level: IbgeLocalityLevel;
  ibge_locality_code: string;
  ibge_locality_label: string;
  ibge_match_type: LocalityMatchType;
  prefer_national_fallback: number;
  weight_mode: WeightMode;
  onboarding_completed: number;
  created_at: string;
  updated_at: string;
}

export type UpsertUserProfileInput = Omit<
  UserProfile,
  'createdAt' | 'updatedAt'
> & {
  createdAt?: string;
  updatedAt?: string;
};

function mapRowToUserProfile(row: UserProfileRow): UserProfile {
  return {
    ufSigla: row.uf_sigla,
    ufNome: row.uf_nome,
    cityIbgeCode: row.city_ibge_code,
    cityName: row.city_name,
    ibgeLocalityLevel: row.ibge_locality_level,
    ibgeLocalityCode: row.ibge_locality_code,
    ibgeLocalityLabel: row.ibge_locality_label,
    ibgeMatchType: row.ibge_match_type,
    preferNationalFallback: row.prefer_national_fallback === 1,
    weightMode: row.weight_mode,
    onboardingCompleted: row.onboarding_completed === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function getUserProfile(): Promise<UserProfile | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<UserProfileRow>(
    'SELECT * FROM user_profile WHERE id = 1;',
  );
  return row ? mapRowToUserProfile(row) : null;
}

export async function upsertUserProfile(
  profile: UpsertUserProfileInput,
): Promise<UserProfile> {
  const db = await getDatabase();
  const now = new Date().toISOString();
  const existing = await getUserProfile();

  const createdAt = profile.createdAt ?? existing?.createdAt ?? now;
  const updatedAt = profile.updatedAt ?? now;

  await db.runAsync(
    `INSERT INTO user_profile (
      id,
      uf_sigla,
      uf_nome,
      city_ibge_code,
      city_name,
      ibge_locality_level,
      ibge_locality_code,
      ibge_locality_label,
      ibge_match_type,
      prefer_national_fallback,
      weight_mode,
      onboarding_completed,
      created_at,
      updated_at
    ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      uf_sigla = excluded.uf_sigla,
      uf_nome = excluded.uf_nome,
      city_ibge_code = excluded.city_ibge_code,
      city_name = excluded.city_name,
      ibge_locality_level = excluded.ibge_locality_level,
      ibge_locality_code = excluded.ibge_locality_code,
      ibge_locality_label = excluded.ibge_locality_label,
      ibge_match_type = excluded.ibge_match_type,
      prefer_national_fallback = excluded.prefer_national_fallback,
      weight_mode = excluded.weight_mode,
      onboarding_completed = excluded.onboarding_completed,
      updated_at = excluded.updated_at;`,
    profile.ufSigla,
    profile.ufNome,
    profile.cityIbgeCode,
    profile.cityName,
    profile.ibgeLocalityLevel,
    profile.ibgeLocalityCode,
    profile.ibgeLocalityLabel,
    profile.ibgeMatchType,
    profile.preferNationalFallback ? 1 : 0,
    profile.weightMode,
    profile.onboardingCompleted ? 1 : 0,
    createdAt,
    updatedAt,
  );

  return {
    ufSigla: profile.ufSigla,
    ufNome: profile.ufNome,
    cityIbgeCode: profile.cityIbgeCode,
    cityName: profile.cityName,
    ibgeLocalityLevel: profile.ibgeLocalityLevel,
    ibgeLocalityCode: profile.ibgeLocalityCode,
    ibgeLocalityLabel: profile.ibgeLocalityLabel,
    ibgeMatchType: profile.ibgeMatchType,
    preferNationalFallback: profile.preferNationalFallback,
    weightMode: profile.weightMode,
    onboardingCompleted: profile.onboardingCompleted,
    createdAt,
    updatedAt,
  };
}

export async function updateWeightMode(mode: WeightMode): Promise<void> {
  const db = await getDatabase();
  const updatedAt = new Date().toISOString();
  await db.runAsync(
    'UPDATE user_profile SET weight_mode = ?, updated_at = ? WHERE id = 1;',
    mode,
    updatedAt,
  );
}

export async function markOnboardingCompleted(): Promise<void> {
  const db = await getDatabase();
  const updatedAt = new Date().toISOString();
  await db.runAsync(
    'UPDATE user_profile SET onboarding_completed = 1, updated_at = ? WHERE id = 1;',
    updatedAt,
  );
}
