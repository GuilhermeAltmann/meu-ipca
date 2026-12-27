import {
  IPCA_CATALOG,
  getCatalogItemById,
  getCatalogItemsByGroup,
} from '@/data/ipcaCatalog';
import { IPCA_GROUPS } from '@/data/ipcaGroups';
import {
  STARTER_PROFILES,
  getItemIdsForStarterProfiles,
} from '@/data/starterProfiles';

describe('IPCA_CATALOG and STARTER_PROFILES integrity', () => {
  it('contains at least 72 curated items with unique IDs and numeric c315 codes', () => {
    expect(IPCA_CATALOG.length).toBeGreaterThanOrEqual(72);

    const ids = new Set<string>();
    const ibgeCodes = new Set<string>();

    for (const item of IPCA_CATALOG) {
      expect(item.id.trim().length).toBeGreaterThan(0);
      expect(ids.has(item.id)).toBe(false);
      ids.add(item.id);

      expect(item.ibgeCode).toMatch(/^\d+$/);
      expect(ibgeCodes.has(item.ibgeCode)).toBe(false);
      ibgeCodes.add(item.ibgeCode);

      expect(item.displayName.trim().length).toBeGreaterThan(0);
      expect(item.ibgeOfficialName.trim().length).toBeGreaterThan(0);
      expect(item.defaultUnit.trim().length).toBeGreaterThan(0);
      expect(item.tags.length).toBeGreaterThan(0);
    }
  });

  it('covers all 9 official IPCA groups', () => {
    for (const group of IPCA_GROUPS) {
      const items = getCatalogItemsByGroup(group.id);
      expect(items.length).toBeGreaterThan(0);
    }
  });

  it('provides accurate ID lookup', () => {
    const arroz = getCatalogItemById('arroz');
    expect(arroz?.ibgeCode).toBe('7173');
    expect(arroz?.groupId).toBe(1);

    const streaming = getCatalogItemById('streaming');
    expect(streaming?.ibgeCode).toBe('47671');
    expect(streaming?.groupId).toBe(9);

    expect(getCatalogItemById('item_inexistente')).toBeUndefined();
  });

  it('ensures all starter profiles only reference valid catalog IDs and match catalog starterProfiles', () => {
    expect(STARTER_PROFILES).toHaveLength(6);

    for (const profile of STARTER_PROFILES) {
      expect(profile.itemIds.length).toBeGreaterThan(0);
      for (const itemId of profile.itemIds) {
        const item = getCatalogItemById(itemId);
        expect(item).toBeDefined();
        expect(item?.starterProfiles).toContain(profile.id);
      }
    }

    const combined = getItemIdsForStarterProfiles(['essencial', 'aluguel']);
    expect(combined).toHaveLength(17);
    expect(combined).toContain('arroz');
    expect(combined).toContain('aluguel');
  });
});
