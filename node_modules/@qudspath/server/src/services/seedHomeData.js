import { homeEdges, homePlaces, homeSources, HOME_DATASET_VERSION } from '../data/homeDataset.js';
import { seedDataset } from './seedDataset.js';

export function seedHomeData(models) {
  return seedDataset(models, {
    sources: homeSources,
    places: homePlaces,
    edges: homeEdges,
    datasetVersion: HOME_DATASET_VERSION,
    dataMode: 'verified',
    keyPrefix: 'home',
    contentLanguages: ['ar', 'en'],
  });
}
