import { CircleMarker, MapContainer, Polygon, TileLayer, useMapEvents } from 'react-leaflet';

const JERUSALEM_CENTER = [31.7784, 35.2296];
const JERUSALEM_BOUNDARY_GUIDE = [
  [31.858, 35.177],
  [31.853, 35.262],
  [31.817, 35.310],
  [31.755, 35.318],
  [31.706, 35.258],
  [31.719, 35.178],
  [31.778, 35.148],
];

function ClickHandler({ onChoose }) {
  useMapEvents({
    click(event) {
      onChoose?.({ longitude: event.latlng.lng, latitude: event.latlng.lat });
    },
  });
  return null;
}

export default function InteractiveMap({ selected, onChoose, label = 'Choose a point on the map' }) {
  const marker = selected ? [selected.latitude, selected.longitude] : null;
  return (
    <div className="map-panel" aria-label={label}>
      <MapContainer center={marker || JERUSALEM_CENTER} zoom={12} scrollWheelZoom={false} className="leaflet-panel-map">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Polygon
          positions={JERUSALEM_BOUNDARY_GUIDE}
          pathOptions={{
            color: '#b7463a',
            fillColor: '#b7463a',
            fillOpacity: 0.04,
            opacity: 0.95,
            weight: 4,
          }}
        />
        <ClickHandler onChoose={onChoose} />
        {marker && <CircleMarker center={marker} radius={8} pathOptions={{ color: '#153b32', fillColor: '#b88a44', fillOpacity: 1, weight: 3 }} />}
      </MapContainer>
      <span className="map-boundary-label">Approx. Jerusalem boundary</span>
    </div>
  );
}
