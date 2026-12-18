import { useEffect, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { LocateFixed, RotateCcw } from 'lucide-react';
import 'leaflet/dist/leaflet.css';
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import { useLanguage } from '../context/LanguageContext';
import { PRESET_LOCATIONS } from '../data/mockData';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

function MapClickHandler({ onSelect }) {
  useMapEvents({
    click(event) {
      const { lat, lng } = event.latlng;
      onSelect(Number(lat.toFixed(5)), Number(lng.toFixed(5)));
    },
  });
  return null;
}

function MapViewUpdater({ lat, lon }) {
  const map = useMap();
  useEffect(() => {
    if (Number.isFinite(lat) && Number.isFinite(lon)) {
      map.setView([lat, lon], map.getZoom(), { animate: true });
    }
  }, [lat, lon, map]);
  return null;
}

export default function FarmMapPicker({ lat, lon, onChange }) {
  const [geoStatus, setGeoStatus] = useState(null);
  const [locating, setLocating] = useState(false);
  const { t } = useLanguage();

  const safeLat = Number.isFinite(Number(lat)) ? Number(lat) : 20.075;
  const safeLon = Number.isFinite(Number(lon)) ? Number(lon) : 74.106;

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus({ key: 'map.geoUnsupported' });
      return;
    }
    setLocating(true);
    setGeoStatus({ key: 'map.geoDetecting' });
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(5));
        const nextLon = Number(pos.coords.longitude.toFixed(5));
        onChange(nextLat, nextLon);
        setLocating(false);
        setGeoStatus({ key: 'map.geoUpdated', vars: { lat: nextLat, lon: nextLon } });
      },
      () => {
        setLocating(false);
        setGeoStatus({ key: 'map.geoDenied' });
      },
      { timeout: 8000 }
    );
  };

  const handleResetDefault = () => {
    const fallback = PRESET_LOCATIONS[0];
    onChange(fallback.lat, fallback.lon);
    setGeoStatus({ key: 'map.pinReset', vars: { name: fallback.name } });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-agri-800/80">
          {t('map.hint')}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={locating}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-sage-300 bg-sage-100 px-3.5 text-[12.5px] font-semibold text-agri-900 transition-colors hover:bg-sage-200 disabled:opacity-60"
          >
            <LocateFixed className="h-3.5 w-3.5 text-[#4A6B1F]" aria-hidden="true" />
            <span>{locating ? t('map.locating') : t('map.useMyLocation')}</span>
          </button>

          <button
            type="button"
            onClick={handleResetDefault}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-cream-300 bg-white px-3.5 text-[12.5px] font-medium text-agri-900 transition-colors hover:bg-sage-50"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#4A6B1F]" aria-hidden="true" />
            <span>{t('map.resetPin')}</span>
          </button>
        </div>
      </div>

      {geoStatus && (
        <p
          className="rounded-xl border border-cream-300 bg-cream-50 px-3.5 py-2 text-[12px] font-medium text-agri-900"
          role="status"
        >
          {t(geoStatus.key, geoStatus.vars)}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[12px] font-medium text-agri-800/75">{t('map.quickAreas')}</span>
        {PRESET_LOCATIONS.map((preset) => {
          const isSelected =
            Math.abs(safeLat - preset.lat) < 0.005 && Math.abs(safeLon - preset.lon) < 0.005;
          return (
            <button
              key={preset.name}
              type="button"
              onClick={() => {
                onChange(preset.lat, preset.lon);
                setGeoStatus({ key: 'map.centeredOn', vars: { name: preset.name } });
              }}
              className={`rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-colors ${
                isSelected
                  ? 'border-[#4A6B1F] bg-[#4A6B1F] text-white'
                  : 'border-cream-300 bg-white text-agri-900 hover:bg-sage-50'
              }`}
            >
              {preset.name}
            </button>
          );
        })}
      </div>

      <div className="h-72 w-full overflow-hidden rounded-2xl border border-cream-300 bg-sage-50 sm:h-80">
        <MapContainer
          center={[safeLat, safeLon]}
          zoom={10}
          scrollWheelZoom={true}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapClickHandler onSelect={onChange} />
          <MapViewUpdater lat={safeLat} lon={safeLon} />
          <Marker
            position={[safeLat, safeLon]}
            draggable={true}
            eventHandlers={{
              dragend: (event) => {
                const pos = event.target.getLatLng();
                onChange(Number(pos.lat.toFixed(5)), Number(pos.lng.toFixed(5)));
              },
            }}
          >
            <Popup>
              {t('map.popupTitle')}
              <br />
              {safeLat.toFixed(4)}, {safeLon.toFixed(4)}
            </Popup>
          </Marker>
        </MapContainer>
      </div>
    </div>
  );
}
