const Skill = require('../models/Skill');
const skillCatalog = require('../data/skillCatalog');

async function seedCatalog() {
  const operations = skillCatalog.map((entry) => ({
    updateOne: {
      filter: { slug: entry.slug },
      update: {
        $set: {
          name: entry.name,
          slug: entry.slug,
          aliases: entry.aliases,
          category: entry.category,
          status: 'approved',
          isApproved: true,
          source: 'catalog',
        },
        $setOnInsert: {
          createdBy: null,
          approvedBy: null,
          approvedAt: new Date(),
        },
      },
      upsert: true,
    },
  }));

  if (operations.length > 0) {
    await Skill.bulkWrite(operations, { ordered: false });
  }

  return Skill.find({ source: 'catalog' }).lean();
}

module.exports = seedCatalog;
