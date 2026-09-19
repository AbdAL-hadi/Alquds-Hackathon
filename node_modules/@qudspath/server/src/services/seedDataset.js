function upsert(filter, document) {
  return { updateOne: { filter, update: { $set: document }, upsert: true } };
}

const categoryFromInterest = Object.freeze({
  culture: 'culture',
  food: 'food',
  history: 'history',
  landmark: 'landmark',
  markets: 'market',
  spirituality: 'religious',
});

function unique(values) {
  return [...new Set(values.filter(Boolean))];
}

function normalizeMapMetadata(place) {
  const categories = unique([
    place.category,
    ...(place.categories || []),
    ...(place.interests || []).map(interest => categoryFromInterest[interest]),
  ]);
  const suitableFor = unique(place.suitableFor || []);
  const bestTime = unique(place.bestTime || []);
  const features = unique([
    ...(place.features || []),
    ...suitableFor,
    ...bestTime,
    ...(place.wheelchairFriendly === true || place.stepFree === true ? ['wheelchair'] : []),
  ]);
  return {
    ...place,
    categories,
    features,
    suitableFor,
    bestTime,
    mapVisibility: place.mapVisibility !== false,
  };
}

export async function seedDataset(models, {
  source,
  sources = source ? [source] : [],
  places,
  edges,
  datasetVersion,
  dataMode,
  keyPrefix,
  contentLanguages = ['ar'],
}) {
  const { Source, Place, RouteNode, RouteEdge, Content } = models;
  await Promise.all([Source.init(), Place.init(), RouteNode.init(), RouteEdge.init(), Content.init()]);
  // Seeds are declarative snapshots. Do not churn updatedAt on an unchanged run.
  const bulkOptions = { timestamps: false };

  const sourceResult = await Source.bulkWrite(sources.map(item => upsert({ key: item.key }, item)), bulkOptions);
  const sourceRows = await Source.find({ key: { $in: sources.map(item => item.key) } }).select('_id key').lean();
  const sourceByKey = new Map(sourceRows.map(item => [item.key, item]));
  const defaultSource = sourceRows.find(item => item.key === source?.key) || sourceRows[0];

  const normalizedPlaces = places.map(normalizeMapMetadata);
  const placeResult = await Place.bulkWrite(normalizedPlaces.map(place => upsert(
    { slug: place.slug },
    {
      ...place,
      operationalSourceId: sourceByKey.get(place.sourceKeys?.[0] || source?.key)?._id || defaultSource?._id || null,
    },
  )), bulkOptions);
  const seededPlaces = await Place.find({ slug: { $in: normalizedPlaces.map(place => place.slug) } }).select('_id slug').lean();
  const placeBySlug = new Map(seededPlaces.map(item => [item.slug, item]));
  const nodeKeys = places.map((_place, index) => `${keyPrefix}-node-${String(index + 1).padStart(2, '0')}`);

  await RouteNode.bulkWrite(places.map((place, index) => upsert(
    { key: nodeKeys[index] },
    {
      key: nodeKeys[index],
      label: place.name.ar,
      location: place.location,
      placeId: placeBySlug.get(place.slug)._id,
      dataMode,
    },
  )), bulkOptions);
  const nodes = await RouteNode.find({ key: { $in: nodeKeys } }).select('_id key').lean();
  const nodeByKey = new Map(nodes.map(node => [node.key, node]));

  await RouteEdge.bulkWrite(edges.map(edge => {
    const fromKey = `${keyPrefix}-node-${String(edge.from + 1).padStart(2, '0')}`;
    const toKey = `${keyPrefix}-node-${String(edge.to + 1).padStart(2, '0')}`;
    return upsert({ key: edge.key }, {
      key: edge.key,
      fromNodeId: nodeByKey.get(fromKey)._id,
      toNodeId: nodeByKey.get(toKey)._id,
      walkMinutes: edge.walkMinutes,
      distanceMeters: edge.distanceMeters,
      geometry: { type: 'LineString', coordinates: [places[edge.from].location.coordinates, places[edge.to].location.coordinates] },
      stairs: null,
      accessibilityStatus: 'unknown',
      availability: 'unknown',
      sourceId: sourceByKey.get(edge.sourceKey || source?.key)?._id || defaultSource?._id,
      datasetVersion,
      dataMode,
    });
  }), bulkOptions);

  const contentOperations = [];
  for (const place of places) {
    const placeId = placeBySlug.get(place.slug)._id;
    const sourceIds = (place.sourceKeys || [source?.key]).map(key => sourceByKey.get(key)?._id).filter(Boolean);
    for (const language of contentLanguages) {
      const key = `${keyPrefix}-content-${place.slug}-${language}-r1`;
      const shortText = place.description[language] || place.description.en;
      const detailedText = place.detailedDescription?.[language] || shortText;
      contentOperations.push(upsert(
        { $or: [{ key }, { placeId, language, revision: 1 }] },
        {
          key,
          placeId,
          language,
          shortText,
          detailedText,
          facts: [{ text: detailedText, sourceIds }],
          contentType: 'factual',
          revision: 1,
          reviewedAt: dataMode === 'verified' ? new Date('2026-09-16T00:00:00.000Z') : null,
          published: true,
          dataMode,
        },
      ));
    }
  }
  await Content.bulkWrite(contentOperations, bulkOptions);

  const [sourceCount, placeCount, routeNodeCount, routeEdgeCount, contentCount] = await Promise.all([
    Source.countDocuments({ key: { $in: sources.map(item => item.key) } }),
    Place.countDocuments({ slug: { $in: normalizedPlaces.map(place => place.slug) } }),
    RouteNode.countDocuments({ key: { $in: nodeKeys } }),
    RouteEdge.countDocuments({ key: { $in: edges.map(edge => edge.key) } }),
    Content.countDocuments({ placeId: { $in: seededPlaces.map(item => item._id) }, revision: 1 }),
  ]);
  return {
    datasetVersion,
    counts: { sources: sourceCount, places: placeCount, routeNodes: routeNodeCount, routeEdges: routeEdgeCount, contents: contentCount },
    changes: {
      sources: {
        inserted: sourceResult.upsertedCount || 0,
        updated: sourceResult.modifiedCount || 0,
        skipped: Math.max(0, (sourceResult.matchedCount || 0) - (sourceResult.modifiedCount || 0)),
      },
      places: {
        inserted: placeResult.upsertedCount || 0,
        updated: placeResult.modifiedCount || 0,
        skipped: Math.max(0, (placeResult.matchedCount || 0) - (placeResult.modifiedCount || 0)),
        duplicateRecordsPrevented: placeResult.matchedCount || 0,
      },
    },
  };
}
