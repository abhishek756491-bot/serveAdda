import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import api from '../api/axios';

const DEFAULT_CENTER = [26.1209, 85.3647]; // Muzaffarpur, Bihar fallback

const makePinIcon = (bg, emoji, pulse = false) =>
  L.divIcon({
    className: '',
    html: `<div style="
      width:36px;height:36px;border-radius:50%;
      background:${bg};color:#fff;font-size:17px;
      display:flex;align-items:center;justify-content:center;
      border:3px solid #fff;box-shadow:0 4px 14px rgba(15,23,42,0.35);
      ${pulse ? 'animation: saPinPulse 1.6s infinite;' : ''}
    ">${emoji}</div>`,
    iconSize: [36, 36],
    iconAnchor: [18, 18],
  });

const LiveMap = ({
  mode = 'picker', // 'picker' | 'tracking'
  bookingId = null,
  role = 'CUSTOMER', // 'CUSTOMER' | 'HOST'
  initialLat = null,
  initialLng = null,
  onLocationPick = null, // ({ lat, lng, address }) => void
}) => {
  const mapElRef = useRef(null);
  const onLocationPickRef = useRef(onLocationPick);
  const initialCoordsRef = useRef({ lat: initialLat, lng: initialLng });
  const mapRef = useRef(null);
  const custMarkerRef = useRef(null);
  const techMarkerRef = useRef(null);
  const routeLineRef = useRef(null);
  const watchIdRef = useRef(null);
  const simTimerRef = useRef(null);


  useEffect(() => {
    onLocationPickRef.current = onLocationPick;
    initialCoordsRef.current = { lat: initialLat, lng: initialLng };
  }, [initialLat, initialLng, onLocationPick]);

  const [pickedCoords, setPickedCoords] = useState({
    lat: initialLat || DEFAULT_CENTER[0],
    lng: initialLng || DEFAULT_CENTER[1],
  });
  const [locInfo, setLocInfo] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');
  const [sharingLive, setSharingLive] = useState(false);
  const [simulating, setSimulating] = useState(false);
  const [geocoding, setGeocoding] = useState(false);

  const reverseGeocode = async (lat, lng) => {
    setGeocoding(true);
    try {
      const resp = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
        { headers: { 'Accept-Language': 'en' } }
      );
      const data = await resp.json();
      const addr = data?.display_name || `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      onLocationPickRef.current?.({ lat, lng, address: addr });
      setStatusMsg('Address updated from map pin.');
    } catch {
      onLocationPickRef.current?.({ lat, lng, address: '' });
      setStatusMsg('Pin saved (could not fetch street name).');
    } finally {
      setGeocoding(false);
    }
  };

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapElRef.current || mapRef.current) return;

    const startLat = initialCoordsRef.current.lat || DEFAULT_CENTER[0];
    const startLng = initialCoordsRef.current.lng || DEFAULT_CENTER[1];
    const map = L.map(mapElRef.current).setView([startLat, startLng], 14);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);
    mapRef.current = map;

    if (mode === 'picker') {
      const marker = L.marker([startLat, startLng], {
        draggable: true,
        icon: makePinIcon('#4F46E5', '🏠'),
      }).addTo(map);
      custMarkerRef.current = marker;

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        setPickedCoords({ lat: pos.lat, lng: pos.lng });
        onLocationPickRef.current?.({ lat: pos.lat, lng: pos.lng });
      });

      map.on('click', (e) => {
        marker.setLatLng(e.latlng);
        setPickedCoords({ lat: e.latlng.lat, lng: e.latlng.lng });
        onLocationPickRef.current?.({ lat: e.latlng.lat, lng: e.latlng.lng });
      });
    }

    return () => {
      if (watchIdRef.current !== null) navigator.geolocation.clearWatch(watchIdRef.current);
      if (simTimerRef.current) clearInterval(simTimerRef.current);
      map.remove();
      mapRef.current = null;
      custMarkerRef.current = null;
      techMarkerRef.current = null;
      routeLineRef.current = null;
    };
  }, [mode]);

  // Sync tracking markers & route line
  const renderTracking = (data) => {
    const map = mapRef.current;
    if (!map || !data) return;

    const hasCust = data.customer_lat != null && data.customer_lng != null;
    const hasTech = data.tech_lat != null && data.tech_lng != null;

    if (hasCust) {
      const pos = [data.customer_lat, data.customer_lng];
      if (!custMarkerRef.current) {
        custMarkerRef.current = L.marker(pos, { icon: makePinIcon('#0F172A', '🏠') })
          .addTo(map)
          .bindPopup('Customer Doorstep');
      } else {
        custMarkerRef.current.setLatLng(pos);
      }
    }

    if (hasTech) {
      const pos = [data.tech_lat, data.tech_lng];
      if (!techMarkerRef.current) {
        techMarkerRef.current = L.marker(pos, { icon: makePinIcon('#4F46E5', '🛵', true) })
          .addTo(map)
          .bindPopup('Assigned Technician (Live)');
      } else {
        techMarkerRef.current.setLatLng(pos);
      }
    }

    if (hasCust && hasTech) {
      const pts = [
        [data.tech_lat, data.tech_lng],
        [data.customer_lat, data.customer_lng],
      ];
      if (!routeLineRef.current) {
        routeLineRef.current = L.polyline(pts, {
          color: '#4F46E5',
          weight: 4,
          dashArray: '8, 8',
        }).addTo(map);
      } else {
        routeLineRef.current.setLatLngs(pts);
      }
      map.fitBounds(pts, { padding: [45, 45], maxZoom: 16 });
    } else if (hasCust) {
      map.setView([data.customer_lat, data.customer_lng], 15);
    } else if (hasTech) {
      map.setView([data.tech_lat, data.tech_lng], 15);
    }
  };

  // Live polling every 4 seconds in tracking mode
  useEffect(() => {
    if (mode !== 'tracking' || !bookingId) return;
    let active = true;

    const pollLocation = async () => {
      try {
        const res = await api.get(`bookings/${bookingId}/location/`);
        if (!active) return;
        setLocInfo(res.data);
        renderTracking(res.data);
      } catch {
        if (active) setStatusMsg('Unable to sync live location.');
      }
    };

    pollLocation();
    const timer = setInterval(pollLocation, 4000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [mode, bookingId]);

  const handleUseMyGPS = () => {
    if (!navigator.geolocation) {
      setStatusMsg('Geolocation is not supported by this browser.');
      return;
    }
    setStatusMsg('Detecting your GPS location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setPickedCoords({ lat, lng });
        if (custMarkerRef.current) custMarkerRef.current.setLatLng([lat, lng]);
        if (mapRef.current) mapRef.current.setView([lat, lng], 16);
        reverseGeocode(lat, lng);
      },
      () => setStatusMsg('Location permission denied. Drag the pin manually on the map.')
    );
  };

  const stopHostBroadcast = async () => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (simTimerRef.current) {
      clearInterval(simTimerRef.current);
      simTimerRef.current = null;
    }
    setSharingLive(false);
    setSimulating(false);
    if (bookingId) {
      try {
        await api.patch(`bookings/${bookingId}/location/`, { is_tracking_active: false });
      } catch {
        console.warn('Could not stop server-side live tracking.');
      }
    }
    setStatusMsg('Live sharing stopped.');
  };

  const handleStartHostGPS = () => {
    if (!navigator.geolocation || !bookingId) {
      setStatusMsg('Browser GPS unavailable.');
      return;
    }
    stopHostBroadcast();
    setSharingLive(true);
    setStatusMsg('Broadcasting live GPS to customer...');
    watchIdRef.current = navigator.geolocation.watchPosition(
      async (pos) => {
        try {
          const res = await api.patch(`bookings/${bookingId}/location/`, {
            tech_lat: pos.coords.latitude,
            tech_lng: pos.coords.longitude,
            is_tracking_active: true,
          });
          setLocInfo(res.data);
          renderTracking(res.data);
        } catch {
          setStatusMsg('GPS update could not be saved. Check the connection.');
        }
      },
      () => setStatusMsg('GPS permission denied. Use Simulate Movement for laptop demo.'),
      { enableHighAccuracy: true, maximumAge: 3000 }
    );
  };

  // Laptop Demo Helper: smoothly moves technician pin toward customer home
  const handleSimulateMovement = async () => {
    if (!bookingId) return;
    stopHostBroadcast();

    const targetLat = locInfo?.customer_lat ?? DEFAULT_CENTER[0];
    const targetLng = locInfo?.customer_lng ?? DEFAULT_CENTER[1];
    let curLat = targetLat + 0.014;
    let curLng = targetLng - 0.014;

    setSimulating(true);
    setStatusMsg('Simulating technician approaching customer doorstep...');

    const pushPoint = async (lat, lng, isActive = true) => {
      try {
        const res = await api.patch(`bookings/${bookingId}/location/`, {
          customer_lat: targetLat,
          customer_lng: targetLng,
          tech_lat: lat,
          tech_lng: lng,
          is_tracking_active: isActive,
        });
        setLocInfo(res.data);
        renderTracking(res.data);
      } catch {
        setStatusMsg('Simulated location update could not be saved.');
      }
    };

    await pushPoint(curLat, curLng, true);

    simTimerRef.current = setInterval(async () => {
      const stepLat = (targetLat - curLat) * 0.22;
      const stepLng = (targetLng - curLng) * 0.22;
      curLat += stepLat;
      curLng += stepLng;

      if (Math.abs(targetLat - curLat) < 0.00025 && Math.abs(targetLng - curLng) < 0.00025) {
        await pushPoint(targetLat, targetLng, false);
        clearInterval(simTimerRef.current);
        simTimerRef.current = null;
        setSimulating(false);
        setStatusMsg('Technician arrived at customer doorstep!');
        return;
      }
      await pushPoint(curLat, curLng, true);
    }, 2500);
  };

  return (
    <div>
      <style>{`
        @keyframes saPinPulse {
          0% { box-shadow: 0 0 0 0 rgba(79, 70, 229, 0.7); }
          70% { box-shadow: 0 0 0 14px rgba(79, 70, 229, 0); }
          100% { box-shadow: 0 0 0 0 rgba(79, 70, 229, 0); }
        }
      `}</style>

      {mode === 'picker' && (
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleUseMyGPS}
              className="btn btn-sm btn-outline-primary rounded-3 fw-semibold"
            >
              📍 Use My Current GPS
            </button>
            <button
              type="button"
              disabled={geocoding}
              onClick={() => reverseGeocode(pickedCoords.lat, pickedCoords.lng)}
              className="btn btn-sm btn-light border rounded-3 fw-semibold"
            >
              {geocoding ? 'Fetching Address...' : 'Fill Address from Pin'}
            </button>
          </div>
          <small className="text-muted">
            {pickedCoords.lat.toFixed(4)}, {pickedCoords.lng.toFixed(4)}
          </small>
        </div>
      )}

      {mode === 'tracking' && (
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <div className="d-flex flex-wrap align-items-center gap-2">
            <span className={`badge rounded-pill px-3 py-2 ${locInfo?.is_tracking_active ? 'bg-success' : 'bg-secondary'}`}>
              {locInfo?.is_tracking_active ? '● LIVE TRACKING ON' : 'Waiting for Technician GPS'}
            </span>
            {locInfo?.distance_km != null && (
              <span className="badge rounded-pill bg-primary-subtle text-primary border px-3 py-2">
                {locInfo.distance_km === 0
                  ? 'Arrived!'
                  : `${locInfo.distance_km} km away • ~${locInfo.eta_mins} min ETA`}
              </span>
            )}
          </div>

          {role === 'HOST' && (
            <div className="d-flex flex-wrap gap-2">
              {!sharingLive && !simulating ? (
                <>
                  <button type="button" onClick={handleStartHostGPS} className="btn btn-sm btn-success rounded-3 fw-semibold">
                    📡 Share Live GPS
                  </button>
                  <button type="button" onClick={handleSimulateMovement} className="btn btn-sm btn-dark rounded-3 fw-semibold">
                    ▶ Simulate Demo
                  </button>
                </>
              ) : (
                <button type="button" onClick={stopHostBroadcast} className="btn btn-sm btn-danger rounded-3 fw-semibold">
                  ■ Stop Sharing
                </button>
              )}
            </div>
          )}
        </div>
      )}

      <div
        ref={mapElRef}
        className="rounded-4 border overflow-hidden"
        style={{ width: '100%', height: mode === 'picker' ? 250 : 370, zIndex: 1 }}
      />

      {statusMsg && <small className="d-block text-muted mt-2">{statusMsg}</small>}
    </div>
  );
};

export default LiveMap;
