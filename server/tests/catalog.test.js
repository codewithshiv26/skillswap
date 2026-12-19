const skillCatalog = require('../src/data/skillCatalog');
const { normalizeSkillSlug } = require('../src/utils/skillSlug');

describe('skill catalog data', () => {
  it('contains at least 50 entries with normalized, unique slugs', () => {
    expect(skillCatalog.length).toBeGreaterThanOrEqual(50);

    const slugs = skillCatalog.map((entry) => entry.slug);
    expect(new Set(slugs).size).toBe(slugs.length);

    for (const entry of skillCatalog) {
      expect(normalizeSkillSlug(entry.name)).toBe(entry.slug);
      expect(entry.name.trim().length).toBeGreaterThan(0);
      expect(entry.category.trim().length).toBeGreaterThan(0);
    }
  });

  it('does not assign the same alias to two skills', () => {
    const aliases = skillCatalog.flatMap((entry) => entry.aliases);
    expect(new Set(aliases).size).toBe(aliases.length);
  });
});
