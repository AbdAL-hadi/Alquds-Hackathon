import { divIcon } from 'leaflet';
import { CircleMarker, Marker, MapContainer, Polyline, Popup, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { useEffect, useMemo } from 'react';
import { buildRouteMarkerData } from './routeMarkerData.js';
import { localizedValue } from '../services/text.js';

const JERUSALEM_CENTER = [31.7784, 35.2296];
const AR_MARKER = '\u0627\u0644\u0645\u062d\u0637\u0629';
const AR_MARKER_DETAIL = '\u062a\u0641\u0627\u0635\u064a\u0644 \u0647\u0630\u0627 \u0627\u0644\u0645\u0643\u0627\u0646 \u0645\u062a\u0627\u062d\u0629 \u0645\u0646 \u0635\u0641\u062d\u0629 \u0627\u0644\u0645\u0643\u0627\u0646.';

function toLatLng(point) {
  if (Array.isArray(point) && point.length === 2 && point.every(Number.isFinite)) return [point[1], point[0]];
  const coordinates = point?.coordinates;
  if (Array.isArray(coordinates) && coordinates.length === 2 && coordinates.every(Number.isFinite)) {
    return [coordinates[1], coordinates[0]];
  }
  return null;
}

function geometryToPositions(geometry) {
  const coordinates = geometry?.type === 'LineString'
    ? geometry.coordinates
    : Array.isArray(geometry)
      ? geometry
      : [];
  return Array.isArray(coordinates) ? coordinates.map(toLatLng).filter(Boolean) : [];
}

function markerIcon(state, index, placeType = 'attraction') {
  return divIcon({
    className: `journey-marker journey-marker--${state} journey-marker--${placeType}`,
    html: `<span>${String(index + 1).padStart(2, '0')}</span>`,
    iconSize: state === 'current' ? [38, 38] : [32, 32],
    iconAnchor: state === 'current' ? [19, 19] : [16, 16],
    popupAnchor: [0, -18],
  });
}

function FitBounds({ positions }) {
  const map = useMap();
  useEffect(() => {
    const updateMap = () => {
      map.invalidateSize();
      if (positions.length >= 2) map.fitBounds(positions, { padding: [24, 24] });
      else if (positions.length === 1) map.setView(positions[0], 16);
    };
    if (typeof requestAnimationFrame !== 'function') {
      updateMap();
      return undefined;
    }
    const frame = requestAnimationFrame(updateMap);
    return () => cancelAnimationFrame(frame);
  }, [map, positions]);
  return null;
}

export default function RouteMap({ geometry, fallbackGeometry, routeSource, stops = [], progress, currentPosition, nextRoute, showLegend = false, showMarkerDetails = true, className = '', onExplorePlace }) {
  const routePositions = useMemo(() => geometryToPositions(geometry), [geometry]);
  const fallbackGeometryPositions = useMemo(() => geometryToPositions(fallbackGeometry), [fallbackGeometry]);
  const nextRoutePositions = useMemo(() => geometryToPositions(nextRoute?.geometry), [nextRoute]);
  const stopPositions = useMemo(() => buildRouteMarkerData(stops, progress), [stops, progress]);
  const fallbackRoutePositions = fallbackGeometryPositions.length >= 2
    ? fallbackGeometryPositions
    : stopPositions.map(stop => stop.position);
  const userPosition = currentPosition ? [currentPosition.latitude, currentPosition.longitude] : null;
  const allPositions = [...routePositions, ...nextRoutePositions, ...fallbackRoutePositions, ...(userPosition ? [userPosition] : [])];

  if (!allPositions.length) {
    return (
      <div className={`map-fallback ${className}`}>
        <strong>{stops.length ? 'Route geometry unavailable' : 'No stops are available'}</strong>
        <span>{stops.length ? 'Showing the estimated journey details instead.' : 'Add places to this journey to see them on the map.'}</span>
      </div>
    );
  }

  return (
    <div className={`route-map ${className}`} data-route-source={routeSource || (routePositions.length ? 'live' : 'fallback')}>
      <MapContainer center={allPositions[0] || JERUSALEM_CENTER} zoom={15} scrollWheelZoom={false} className="leaflet-route-map">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitBounds positions={allPositions} />
        {routePositions.length >= 2 && <Polyline positions={routePositions} pathOptions={{ color: '#b88a44', weight: 5, opacity: 0.85 }} />}
        {!routePositions.length && fallbackRoutePositions.length >= 2 && <Polyline positions={fallbackRoutePositions} pathOptions={{ color: '#b88a44', weight: 4, opacity: 0.7, dashArray: '7 6' }} />}
        {nextRoutePositions.length >= 2 && <Polyline positions={nextRoutePositions} pathOptions={{ color: '#153b32', weight: 5, opacity: 0.9 }} />}
        {stopPositions.map((stop, index) => (
          <Marker
            key={stop.placeId == null ? stop.slug || index : String(stop.placeId)}
            position={stop.position}
            icon={markerIcon(stop.state, (stop.stopNumber || index + 1) - 1, stop.placeType)}
            interactive={showMarkerDetails}
          >
            {showMarkerDetails && (
              <>
                <Popup>
                  <div className="marker-popup" dir="rtl">
                    <strong>{localizedValue(stop.name, 'ar') || stop.slug || AR_MARKER + ' ' + (index + 1)}</strong>
                    <span>{stop.placeType || stop.category || 'place'}</span>
                    <p>{localizedValue(stop.description, 'ar') || AR_MARKER_DETAIL}</p>
                    <button type="button" onClick={() => onExplorePlace?.({ ...stop, placeId: stop.placeId == null ? '' : String(stop.placeId) })}>
                      Explore this place
                    </button>
                  </div>
                </Popup>
                <Tooltip>{localizedValue(stop.name, 'en') || stop.slug || 'Stop ' + (index + 1)}</Tooltip>
              </>
            )}
          </Marker>
        ))}
        {userPosition && (
          <CircleMarker center={userPosition} radius={8} pathOptions={{ color: '#ffffff', fillColor: '#2f80ed', fillOpacity: 1, weight: 3 }}>
            <Tooltip>Your current position</Tooltip>
          </CircleMarker>
        )}
      </MapContainer>
      {showLegend && (
        <div className="route-map-legend" aria-label="Route legend">
          <span><i className="route-map-legend__dot route-map-legend__dot--visited" />Visited</span>
          <span><i className="route-map-legend__dot route-map-legend__dot--current" />Here</span>
          <span><i className="route-map-legend__dot route-map-legend__dot--skipped" />Skipped</span>
          <span><i className="route-map-legend__dot route-map-legend__dot--upcoming" />Ahead</span>
        </div>
      )}
    </div>
  );
}
