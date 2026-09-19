import { demoEdges, demoPlaces, demoSource, DEMO_DATASET_VERSION } from '../data/demoDataset.js';
import { seedDataset } from './seedDataset.js';

export function seedDemoData(models) {
  return seedDataset(models, {
    source: demoSource,
    places: demoPlaces,
    edges: demoEdges,
    datasetVersion: DEMO_DATASET_VERSION,
    dataMode: 'demo',
    keyPrefix: 'demo',
  });
}
