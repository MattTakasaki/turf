import { PrismaClient } from "@prisma/client";
import { METRIC_CATEGORIES } from "../lib/metrics";

// Idempotent: seeds the Field Data category/field taxonomy. Safe to re-run;
// does not touch DataRecord rows.
export async function seedMetrics(prisma: PrismaClient) {
  for (let ci = 0; ci < METRIC_CATEGORIES.length; ci++) {
    const cat = METRIC_CATEGORIES[ci];
    await prisma.metricCategory.upsert({
      where: { key: cat.key },
      create: { key: cat.key, label: cat.label, sortOrder: ci },
      update: { label: cat.label, sortOrder: ci },
    });
    for (let fi = 0; fi < cat.fields.length; fi++) {
      const f = cat.fields[fi];
      await prisma.metricField.upsert({
        where: { key: f.key },
        create: {
          key: f.key,
          categoryKey: cat.key,
          label: f.label,
          unit: f.unit ?? null,
          valueType: f.valueType,
          options: JSON.stringify(f.options ?? []),
          ratingMax: f.ratingMax ?? null,
          sortOrder: fi,
          builtin: true,
        },
        update: {
          label: f.label,
          unit: f.unit ?? null,
          valueType: f.valueType,
          options: JSON.stringify(f.options ?? []),
          ratingMax: f.ratingMax ?? null,
          sortOrder: fi,
        },
      });
    }
  }
}

if (process.argv[1] && process.argv[1].endsWith("seedMetrics.ts")) {
  const prisma = new PrismaClient();
  seedMetrics(prisma)
    .then(async () => {
      const cats = await prisma.metricCategory.count();
      const fields = await prisma.metricField.count();
      console.log(`Metrics seeded: ${cats} categories, ${fields} fields.`);
      await prisma.$disconnect();
    })
    .catch(async (e) => {
      console.error(e);
      await prisma.$disconnect();
      process.exit(1);
    });
}
