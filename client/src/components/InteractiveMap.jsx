import { CircleMarker, MapContainer, TileLayer, useMapEvents } from 'react-leaflet';

const JERUSALEM_CENTER = [31.7784, 35.2296];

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
      <MapContainer center={marker || JERUSALEM_CENTER} zoom={15} scrollWheelZoom={false} className="leaflet-panel-map">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ClickHandler onChoose={onChoose} />
        {marker && <CircleMarker center={marker} radius={8} pathOptions={{ color: '#153b32', fillColor: '#b88a44', fillOpacity: 1, weight: 3 }} />}
      </MapContainer>
    </div>
  );
}
