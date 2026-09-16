function toLatLng(point) {
  if (Array.isArray(point)) return [point[1], point[0]];
  const coordinates = point?.coordinates;
  if (Array.isArray(coordinates) && coordinates.length === 2) return [coordinates[1], coordinates[0]];
  return null;
}

export function buildRouteMarkerData(stops = [], progress = {}) {
  const visited = new Set((progress.visitedStops || []).map(String));
  const skipped = new Set((progress.skippedStops || []).map(String));
  const currentIndex = progress.currentStopIndex ?? 0;
  return stops.map((stop, index) => {
    const id = stop.placeId == null ? null : String(stop.placeId);
    const isVisited = Boolean(id && visited.has(id));
    const isSkipped = Boolean(id && skipped.has(id));
    return {
      ...stop,
      stopNumber: index + 1,
      position: toLatLng(stop.location),
      state: isVisited ? 'visited' : isSkipped ? 'skipped' : index === currentIndex ? 'current' : 'upcoming',
    };
  }).filter(stop => stop.position);
}
