import { realEdges, realPlaces, realSources, REAL_DATASET_VERSION } from '../data/realDataset.js';
import { seedDataset } from './seedDataset.js';

export async function seedRealData(models) {
  const result = await seedDataset(models, {
    sources: realSources,
    places: realPlaces,
    edges: realEdges,
    datasetVersion: REAL_DATASET_VERSION,
    dataMode: 'verified',
    keyPrefix: 'real',
    contentLanguages: ['ar', 'en'],
  });
  return { ...result, origin: 'local-curated-fallback' };
}
