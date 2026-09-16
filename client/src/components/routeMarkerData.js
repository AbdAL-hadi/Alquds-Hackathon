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
    const completed = Boolean(id && (visited.has(id) || skipped.has(id)));
    return {
      ...stop,
      position: toLatLng(stop.location),
      state: completed ? 'completed' : index === currentIndex ? 'current' : 'upcoming',
    };
  }).filter(stop => stop.position);
}
