import { useEffect, useState } from 'react';
import { MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { AlertCircle, Loader2, LocateFixed, RotateCcw } from 'lucide-react';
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

const DEFAULT_CENTER = PRESET_LOCATIONS[0];

function roundCoord(value) {
  return Number(Number(value).toFixed(5));
}

function isValidCoord(value) {
  return value !== '' && value !== null && value !== undefined && Number.isFinite(Number(value));
}

function MapClickHandler({ onSelect }) {
  useMapEvents({
    click(event) {
      const { lat, lng } = event.latlng;
      onSelect(roundCoord(lat), roundCoord(lng));
    },
  });
  return null;
}

function MapViewUpdater({ lat, lon, active }) {
  const map = useMap();
  useEffect(() => {
    if (active && Number.isFinite(lat) && Number.isFinite(lon)) {
      map.setView([lat, lon], map.getZoom(), { animate: true });
    }
  }, [lat, lon, active, map]);
  return null;
}

export default function FarmMapPicker({ lat, lon, onChange }) {
  const [geoStatus, setGeoStatus] = useState(null);
  const [locating, setLocating] = useState(false);
  const { t } = useLanguage();

  const hasPin = isValidCoord(lat) && isValidCoord(lon);
  const pinLat = hasPin ? roundCoord(lat) : null;
  const pinLon = hasPin ? roundCoord(lon) : null;

  const handleSelectCoord = (nextLat, nextLon) => {
    const roundedLat = roundCoord(nextLat);
    const roundedLon = roundCoord(nextLon);
    onChange(roundedLat, roundedLon);
    setGeoStatus(null);
  };

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus({ type: 'error', key: 'map.geoUnsupported' });
      return;
    }
    setLocating(true);
    setGeoStatus({ type: 'info', key: 'map.geoDetecting' });

    const onSuccess = (pos) => {
      const nextLat = roundCoord(pos.coords.latitude);
      const nextLon = roundCoord(pos.coords.longitude);
      onChange(nextLat, nextLon);
      setLocating(false);
      setGeoStatus({
        type: 'success',
        key: 'map.geoUpdated',
        vars: { lat: nextLat.toFixed(5), lon: nextLon.toFixed(5) },
      });
    };

    const onError = (err) => {
      setLocating(false);
      if (err?.code === 1) {
        setGeoStatus({ type: 'error', key: 'map.geoDenied' });
      } else if (err?.code === 2) {
        setGeoStatus({ type: 'error', key: 'map.geoUnavailable' });
      } else if (err?.code === 3) {
        setGeoStatus({ type: 'error', key: 'map.geoTimeout' });
      } else {
        setGeoStatus({ type: 'error', key: 'map.geoDenied' });
      }
    };

    navigator.geolocation.getCurrentPosition(
      onSuccess,
      (err) => {
        if (err?.code === 2 || err?.code === 3) {
          navigator.geolocation.getCurrentPosition(onSuccess, onError, {
            enableHighAccuracy: true,
            timeout: 30000,
          });
        } else {
          onError(err);
        }
      },
      { enableHighAccuracy: false, timeout: 15000, maximumAge: 600000 }
    );
  };

  const handleResetDefault = () => {
    const fallback = PRESET_LOCATIONS[0];
    onChange(roundCoord(fallback.lat), roundCoord(fallback.lon));
    setGeoStatus({ type: 'info', key: 'map.pinReset', vars: { name: fallback.name } });
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <p className="text-[13px] text-agri-800/80">
          {t('map.hint')}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={locating}
            aria-busy={locating}
            className="inline-flex h-9 items-center gap-1.5 rounded-full border border-sage-300 bg-sage-100 px-3.5 text-[12.5px] font-semibold text-agri-900 transition-colors hover:bg-sage-200 disabled:cursor-wait disabled:opacity-70"
          >
            {locating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#4A6B1F]" aria-hidden="true" />
            ) : (
              <LocateFixed className="h-3.5 w-3.5 text-[#4A6B1F]" aria-hidden="true" />
            )}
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
          role={geoStatus.type === 'error' ? 'alert' : 'status'}
          className={`flex items-start gap-2 rounded-xl border px-3.5 py-2 text-[12px] font-medium ${
            geoStatus.type === 'error'
              ? 'border-red-200 bg-red-50 text-red-800'
              : geoStatus.type === 'success'
                ? 'border-sage-300 bg-sage-100 text-agri-900'
                : 'border-cream-300 bg-cream-50 text-agri-900'
          }`}
        >
          {geoStatus.type === 'error' && (
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" aria-hidden="true" />
          )}
          <span>{t(geoStatus.key, geoStatus.vars)}</span>
        </p>
      )}

      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[12px] font-medium text-agri-800/75">{t('map.quickAreas')}</span>
        {PRESET_LOCATIONS.map((preset) => {
          const label = preset.key ? t(`map.presets.${preset.key}`) : preset.name;
          const isSelected =
            hasPin &&
            Math.abs(pinLat - preset.lat) < 0.005 &&
            Math.abs(pinLon - preset.lon) < 0.005;
          return (
            <button
              key={preset.name}
              type="button"
              onClick={() => {
                onChange(roundCoord(preset.lat), roundCoord(preset.lon));
                setGeoStatus({ type: 'info', key: 'map.centeredOn', vars: { name: label } });
              }}
              aria-pressed={isSelected}
              className={`rounded-full border px-3 py-1 text-[11.5px] font-semibold transition-colors ${
                isSelected
                  ? 'border-[#4A6B1F] bg-[#4A6B1F] text-white'
                  : 'border-cream-300 bg-white text-agri-900 hover:bg-sage-50'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div className="h-72 w-full overflow-hidden rounded-2xl border border-cream-300 bg-sage-50 sm:h-80">
        <MapContainer
          center={[hasPin ? pinLat : DEFAULT_CENTER.lat, hasPin ? pinLon : DEFAULT_CENTER.lon]}
          zoom={10}
          scrollWheelZoom={true}
          className="h-full w-full"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <MapClickHandler onSelect={handleSelectCoord} />
          <MapViewUpdater lat={pinLat} lon={pinLon} active={hasPin} />
          {hasPin && (
            <Marker
              position={[pinLat, pinLon]}
              draggable={true}
              eventHandlers={{
                dragend: (event) => {
                  const pos = event.target.getLatLng();
                  handleSelectCoord(pos.lat, pos.lng);
                },
              }}
            >
              <Popup>
                {t('map.popupTitle')}
                <br />
                {pinLat.toFixed(5)}, {pinLon.toFixed(5)}
              </Popup>
            </Marker>
          )}
        </MapContainer>
      </div>
    </div>
  );
}
