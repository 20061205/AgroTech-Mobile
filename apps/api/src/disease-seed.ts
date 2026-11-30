import type { Db } from 'mongodb';
import { diseaseCatalog } from './disease-catalog.js';

/** Upserts draft model-label guides only for crops that exist in the crop database. */
export async function ensureDiseaseGuides(database: Db, cropDatabase: Db) {
  const crops = await cropDatabase.collection('crops').find({}, { projection: { _id: 1, name: 1, cropKey: 1 } }).toArray();
  const byKey = new Map(crops.flatMap(crop => [crop.name, crop.cropKey].filter((value): value is string => typeof value === 'string').map(value => [value.toLowerCase(), crop] as const)));
  const collection = database.collection('diseaseGuides');
  await collection.createIndex({ cropId: 1, diseaseKey: 1 }, { unique: true });
  for (const item of diseaseCatalog) {
    const crop = byKey.get(item.cropKey.toLowerCase());
    if (!crop) continue;
    await collection.updateOne(
      { cropId: crop._id, diseaseKey: item.diseaseKey },
      { $setOnInsert: { ...item, cropId: crop._id, contentStatus: 'DRAFT_FOR_AGRONOMIST_REVIEW', createdAt: new Date(), updatedAt: new Date() } },
      { upsert: true },
    );
  }
}
