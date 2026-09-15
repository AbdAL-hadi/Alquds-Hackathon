import { demoEdges, demoPlaces, demoSource, DEMO_DATASET_VERSION } from '../data/demoDataset.js';

function upsert(filter, document) {
  return { updateOne: { filter, update: { $set: document }, upsert: true } };
}

export async function seedDemoData(models) {
  const { Source, Place, RouteNode, RouteEdge, Content } = models;
  await Promise.all([Source.init(), Place.init(), RouteNode.init(), RouteEdge.init(), Content.init()]);

  await Source.bulkWrite([upsert({ key: demoSource.key }, demoSource)]);
  const source = await Source.findOne({ key: demoSource.key }).select('_id').lean();

  await Place.bulkWrite(demoPlaces.map(place => upsert(
    { slug: place.slug },
    { ...place, operationalSourceId: source._id },
  )));
  const places = await Place.find({ slug: { $in: demoPlaces.map(place => place.slug) } }).select('_id slug').lean();
  const placeBySlug = new Map(places.map(place => [place.slug, place]));
  const nodeKeys = demoPlaces.map((_place, index) => `demo-node-${String(index + 1).padStart(2, '0')}`);

  await RouteNode.bulkWrite(demoPlaces.map((place, index) => upsert(
    { key: nodeKeys[index] },
    {
      key: nodeKeys[index],
      label: place.name.ar,
      location: place.location,
      placeId: placeBySlug.get(place.slug)._id,
      dataMode: 'demo',
    },
  )));
  const nodes = await RouteNode.find({ key: { $in: nodeKeys } }).select('_id key').lean();
  const nodeByKey = new Map(nodes.map(node => [node.key, node]));

  await RouteEdge.bulkWrite(demoEdges.map(edge => {
    const fromKey = `demo-node-${String(edge.from + 1).padStart(2, '0')}`;
    const toKey = `demo-node-${String(edge.to + 1).padStart(2, '0')}`;
    return upsert({ key: edge.key }, {
      key: edge.key,
      fromNodeId: nodeByKey.get(fromKey)._id,
      toNodeId: nodeByKey.get(toKey)._id,
      walkMinutes: edge.walkMinutes,
      distanceMeters: edge.distanceMeters,
      geometry: {
        type: 'LineString',
        coordinates: [demoPlaces[edge.from].location.coordinates, demoPlaces[edge.to].location.coordinates],
      },
      stairs: null,
      accessibilityStatus: 'unknown',
      availability: 'unknown',
      sourceId: source._id,
      datasetVersion: DEMO_DATASET_VERSION,
      dataMode: 'demo',
    });
  }));

  await Content.bulkWrite(demoPlaces.map(place => {
    const placeId = placeBySlug.get(place.slug)._id;
    const key = `demo-content-${place.slug}-ar-r1`;
    return upsert(
      { $or: [{ key }, { placeId, language: 'ar', revision: 1 }] },
      {
        key,
        placeId,
        language: 'ar',
        shortText: place.description.ar,
        detailedText: `${place.description.ar} هذا المحتوى موسوم كتجريبي ويُستبدل لاحقًا بمحتوى مراجع ومُسند إلى مصادر موثوقة.`,
        facts: [],
        contentType: 'factual',
        revision: 1,
        reviewedAt: null,
        published: true,
        dataMode: 'demo',
      },
    );
  }));

  const [sources, seededPlaces, routeNodes, routeEdges, contents] = await Promise.all([
    Source.countDocuments({ key: demoSource.key }),
    Place.countDocuments({ slug: { $in: demoPlaces.map(place => place.slug) } }),
    RouteNode.countDocuments({ key: { $in: nodeKeys } }),
    RouteEdge.countDocuments({ key: { $in: demoEdges.map(edge => edge.key) } }),
    Content.countDocuments({ placeId: { $in: places.map(place => place._id) }, language: 'ar', revision: 1 }),
  ]);
  return { datasetVersion: DEMO_DATASET_VERSION, counts: { sources, places: seededPlaces, routeNodes, routeEdges, contents } };
}
