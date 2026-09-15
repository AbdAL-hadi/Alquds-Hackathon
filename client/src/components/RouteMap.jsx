import { CircleMarker, MapContainer, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { useEffect, useMemo } from 'react';

const JERUSALEM_CENTER = [31.7784, 35.2296];

function toLatLng(point) {
  if (Array.isArray(point)) return [point[1], point[0]];
  const coordinates = point?.coordinates;
  if (Array.isArray(coordinates)) return [coordinates[1], coordinates[0]];
  return null;
}

function FitBounds({ positions }) {
  const map = useMap();
  useEffect(() => {
    if (positions.length >= 2) map.fitBounds(positions, { padding: [24, 24] });
    else if (positions.length === 1) map.setView(positions[0], 16);
  }, [map, positions]);
  return null;
}

export default function RouteMap({ geometry, stops = [], progress, currentPosition, nextRoute, className = '' }) {
  const routePositions = useMemo(() => (
    geometry?.type === 'LineString' ? geometry.coordinates.map(toLatLng).filter(Boolean) : []
  ), [geometry]);
  const nextRoutePositions = useMemo(() => (
    nextRoute?.geometry?.type === 'LineString' ? nextRoute.geometry.coordinates.map(toLatLng).filter(Boolean) : []
  ), [nextRoute]);
  const stopPositions = stops.map(stop => ({ ...stop, position: toLatLng(stop.location) })).filter(stop => stop.position);
  const userPosition = currentPosition ? [currentPosition.latitude, currentPosition.longitude] : null;
  const allPositions = [...routePositions, ...nextRoutePositions, ...stopPositions.map(stop => stop.position), ...(userPosition ? [userPosition] : [])];

  if (!allPositions.length) {
    return (
      <div className={`map-fallback ${className}`}>
        <strong>Live route map unavailable</strong>
        <span>Showing the estimated journey details instead.</span>
      </div>
    );
  }

  const visited = new Set(progress?.visitedStops || []);
  const skipped = new Set(progress?.skippedStops || []);
  const currentIndex = progress?.currentStopIndex ?? 0;

  return (
    <div className={`route-map ${className}`}>
      <MapContainer center={allPositions[0] || JERUSALEM_CENTER} zoom={15} scrollWheelZoom={false} className="leaflet-route-map">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitBounds positions={allPositions} />
        {routePositions.length >= 2 && <Polyline positions={routePositions} pathOptions={{ color: '#b88a44', weight: 5, opacity: 0.85 }} />}
        {nextRoutePositions.length >= 2 && <Polyline positions={nextRoutePositions} pathOptions={{ color: '#153b32', weight: 5, opacity: 0.9 }} />}
        {stopPositions.map((stop, index) => {
          const done = visited.has(stop.placeId) || skipped.has(stop.placeId);
          const isCurrent = index === currentIndex && !done;
          return (
            <CircleMarker
              key={stop.placeId || stop.slug || index}
              center={stop.position}
              radius={isCurrent ? 9 : 7}
              pathOptions={{
                color: isCurrent ? '#b88a44' : done ? '#153b32' : '#f7f4ed',
                fillColor: done ? '#153b32' : isCurrent ? '#b88a44' : '#f7f4ed',
                fillOpacity: 1,
                weight: 3,
              }}
            >
              <Tooltip>{stop.name?.en || stop.slug || `Stop ${index + 1}`}</Tooltip>
            </CircleMarker>
          );
        })}
        {userPosition && (
          <CircleMarker center={userPosition} radius={8} pathOptions={{ color: '#ffffff', fillColor: '#2f80ed', fillOpacity: 1, weight: 3 }}>
            <Tooltip>Your current position</Tooltip>
          </CircleMarker>
        )}
      </MapContainer>
    </div>
  );
}
