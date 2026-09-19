import { hospitalityEdges, hospitalityPlaces, hospitalitySources, HOSPITALITY_DATASET_VERSION } from '../data/hospitalityDataset.js';
import { seedDataset } from './seedDataset.js';

export function seedHospitalityData(models) {
  return seedDataset(models, {
    sources: hospitalitySources,
    places: hospitalityPlaces,
    edges: hospitalityEdges,
    datasetVersion: HOSPITALITY_DATASET_VERSION,
    dataMode: 'verified',
    keyPrefix: 'hospitality',
    contentLanguages: ['ar', 'en'],
  });
}
