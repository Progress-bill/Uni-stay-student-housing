import React, { useState, useEffect, useRef, useMemo, memo } from 'react';
import { 
  MapContainer, 
  TileLayer, 
  Marker, 
  Popup, 
  Polyline, 
  Circle, 
  useMap, 
  useMapEvents 
} from 'react-leaflet';
import L from 'leaflet';
import { 
  Video, 
  MessageCircle, 
  MapPin, 
  Navigation, 
  LocateFixed, 
  Route, 
  ExternalLink, 
  Search, 
  X, 
  Loader2, 
  Compass, 
  CheckCircle2,
  AlertCircle,
  Save
} from 'lucide-react';

// Fly map to new center point (only when coordinates actually change)
function ChangeView({ center, zoom }) {
  const map = useMap();
  const lat = center?.[0];
  const lng = center?.[1];
  const lastCenteredRef = useRef({ lat: null, lng: null, zoom: null });

  useEffect(() => {
    if (Number.isFinite(lat) && Number.isFinite(lng)) {
      const targetZoom = zoom || 15;
      const prev = lastCenteredRef.current;
      const moved =
        prev.lat === null ||
        prev.lng === null ||
        Math.abs(prev.lat - lat) > 0.000001 ||
        Math.abs(prev.lng - lng) > 0.000001 ||
        prev.zoom !== targetZoom;

      if (moved) {
        lastCenteredRef.current = { lat, lng, zoom: targetZoom };
        const effectiveZoom = Math.max(map.getZoom() || targetZoom, targetZoom);
        map.flyTo([lat, lng], effectiveZoom, { duration: 0.7 });
      }
    }
  }, [lat, lng, zoom, map]);
  return null;
}

// Auto fit map bounds when a route is generated
function RouteFitBounds({ coordinates }) {
  const map = useMap();
  useEffect(() => {
    if (coordinates && coordinates.length > 0) {
      const bounds = L.latLngBounds(coordinates);
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 16 });
    }
  }, [coordinates, map]);
  return null;
}

// Click listener for location pinning
function MapClickHandler({ active, onLocationSelect }) {
  useMapEvents({
    click(e) {
      if (active && onLocationSelect) {
        onLocationSelect(e.latlng.lat, e.latlng.lng);
      }
    }
  });
  return null;
}

// Custom Room Price Badge Pin
const createPriceIcon = (rent, priceGroup, isSelected) => {
  const groupClass = priceGroup === 'budget' ? 'budget' : priceGroup === 'premium' ? 'premium' : '';
  const activeClass = isSelected ? 'active' : '';
  
  return L.divIcon({
    className: 'custom-div-icon',
    html: `
      <div class="custom-price-pin ${groupClass} ${activeClass}">
        <span>₹${(rent / 1000).toFixed(1)}k</span>
      </div>
    `,
    iconSize: [60, 26],
    iconAnchor: [30, 13]
  });
};

// Custom User Live GPS Radar Dot
const createUserLocationIcon = () => {
  return L.divIcon({
    className: 'custom-user-gps-icon',
    html: `
      <div style="position: relative; display: flex; align-items: center; justify-content: center; width: 32px; height: 32px;">
        <div style="position: absolute; width: 32px; height: 32px; border-radius: 9999px; background-color: rgba(59, 130, 246, 0.4); animation: ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite;"></div>
        <div style="width: 18px; height: 18px; border-radius: 9999px; background: linear-gradient(135deg, #2563eb, #1d4ed8); border: 2.5px solid #ffffff; box-shadow: 0 4px 10px rgba(37, 99, 235, 0.5); display: flex; align-items: center; justify-content: center;">
          <div style="width: 6px; height: 6px; border-radius: 9999px; background-color: #ffffff;"></div>
        </div>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16]
  });
};

// Custom Pinned Marker Icon
const createCustomPinIcon = () => {
  return L.divIcon({
    className: 'custom-pin-drop-icon',
    html: `
      <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; filter: drop-shadow(0 4px 6px rgba(0,0,0,0.3));">
        <div style="background: linear-gradient(135deg, #ef4444, #dc2626); color: white; padding: 6px; border-radius: 9999px; border: 2px solid white; display: flex; align-items: center; justify-content: center; width: 30px; height: 30px; box-shadow: 0 2px 5px rgba(0,0,0,0.2);">
          <span style="font-size: 14px;">📍</span>
        </div>
        <div style="width: 4px; height: 6px; background-color: #dc2626; border-radius: 2px;"></div>
      </div>
    `,
    iconSize: [32, 38],
    iconAnchor: [16, 38]
  });
};

// Calculate geodesic distance fallback in km
const calculateGeodesicDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // km
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a = 
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

function MapView({ 
  rooms = [], 
  selectedRoom, 
  onSelectRoom, 
  onWatchVideo,
  pickerMode = false,
  pickerLocation = null,
  onLocationSelect = null,
  hideSearchWidget = false,
  repinningRoom = null,
  onStartRepin = null,
  onCancelRepin = null,
  onSaveRepin = null,
  canManageRoom = null
}) {
  // Live User GPS state
  const [userLocation, setUserLocation] = useState(null);
  const [locatingUser, setLocatingUser] = useState(false);
  const [gpsStatusMsg, setGpsStatusMsg] = useState('');
  const gpsStatusTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (gpsStatusTimerRef.current) {
        clearTimeout(gpsStatusTimerRef.current);
      }
    };
  }, []);

  const isRepinning = Boolean(!pickerMode && repinningRoom);

  // Custom Dropped Pin state
  const [pinModeActive, setPinModeActive] = useState(pickerMode);
  const [droppedPin, setDroppedPin] = useState(pickerLocation || null);
  const [pinAddress, setPinAddress] = useState('');
  const [fetchingAddress, setFetchingAddress] = useState(false);
  const [savingRepin, setSavingRepin] = useState(false);
  const [repinError, setRepinError] = useState('');

  // Search Address / Landmark state
  const [searchQuery, setSearchQuery] = useState('');
  const [searchingPlace, setSearchingPlace] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);

  // Navigation Route state (OSRM API)
  const [activeRoute, setActiveRoute] = useState(null);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [routeError, setRouteError] = useState('');

  // Default coordinate center (Campus Zone)
  const defaultCenter = [31.2536, 75.7037];
  const initialLat =
    selectedRoom && Number.isFinite(Number(selectedRoom.latitude))
      ? Number(selectedRoom.latitude)
      : pickerLocation && Number.isFinite(Number(pickerLocation.lat))
      ? Number(pickerLocation.lat)
      : rooms.length > 0 && Number.isFinite(Number(rooms[0].latitude))
      ? Number(rooms[0].latitude)
      : defaultCenter[0];
  const initialLng =
    selectedRoom && Number.isFinite(Number(selectedRoom.longitude))
      ? Number(selectedRoom.longitude)
      : pickerLocation && Number.isFinite(Number(pickerLocation.lng))
      ? Number(pickerLocation.lng)
      : rooms.length > 0 && Number.isFinite(Number(rooms[0].longitude))
      ? Number(rooms[0].longitude)
      : defaultCenter[1];

  const [mapCenter, setMapCenter] = useState([initialLat, initialLng]);

  useEffect(() => {
    if (selectedRoom && Number.isFinite(Number(selectedRoom.latitude)) && Number.isFinite(Number(selectedRoom.longitude))) {
      setMapCenter([Number(selectedRoom.latitude), Number(selectedRoom.longitude)]);
    }
  }, [selectedRoom?.id, selectedRoom?.latitude, selectedRoom?.longitude]);

  // Clear stale route if selectedRoom's coordinates changed after re-pinning
  useEffect(() => {
    if (!activeRoute || !selectedRoom) return;
    if (
      activeRoute.roomId === selectedRoom.id &&
      (Math.abs(activeRoute.destLat - Number(selectedRoom.latitude)) > 0.00001 ||
        Math.abs(activeRoute.destLng - Number(selectedRoom.longitude)) > 0.00001)
    ) {
      setActiveRoute(null);
    }
  }, [activeRoute, selectedRoom?.id, selectedRoom?.latitude, selectedRoom?.longitude]);

  // Sync pickerLocation changes (e.g. Quick Set, Locate on Map, Use My GPS, or manual Lat/Lng edit)
  useEffect(() => {
    if (!pickerMode || !pickerLocation) return;
    const nextLat = parseFloat(pickerLocation.lat);
    const nextLng = parseFloat(pickerLocation.lng);
    if (Number.isFinite(nextLat) && Number.isFinite(nextLng)) {
      setDroppedPin((prev) => {
        if (prev && Math.abs(prev.lat - nextLat) < 0.000001 && Math.abs(prev.lng - nextLng) < 0.000001) {
          return prev;
        }
        return { lat: nextLat, lng: nextLng };
      });
      setMapCenter([nextLat, nextLng]);
    }
  }, [pickerMode, pickerLocation?.lat, pickerLocation?.lng]);

  // Sync repinningRoom mode when Admin/Agent clicks "Pin Map" on a RoomCard or "Re-pin GPS" on a marker popup
  useEffect(() => {
    if (pickerMode) return;
    if (repinningRoom) {
      const rLat = Number.isFinite(Number(repinningRoom.latitude)) ? Number(repinningRoom.latitude) : defaultCenter[0];
      const rLng = Number.isFinite(Number(repinningRoom.longitude)) ? Number(repinningRoom.longitude) : defaultCenter[1];
      setPinModeActive(true);
      setDroppedPin({ lat: rLat, lng: rLng });
      setPinAddress(repinningRoom.address || '');
      setMapCenter([rLat, rLng]);
      setRepinError('');
      setActiveRoute(null);
    } else {
      setPinModeActive(false);
      setDroppedPin(null);
      setPinAddress('');
      setRepinError('');
    }
  }, [pickerMode, repinningRoom?.id]);

  // Connect to Live GPS Location
  const handleConnectGPS = () => {
    if (!('geolocation' in navigator)) {
      alert('GPS Geolocation is not supported by your browser.');
      return;
    }

    setLocatingUser(true);
    setGpsStatusMsg('Acquiring live GPS satellite position...');

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: parseFloat(pos.coords.latitude.toFixed(5)),
          lng: parseFloat(pos.coords.longitude.toFixed(5)),
          accuracy: Math.round(pos.coords.accuracy)
        };
        setUserLocation(coords);
        setMapCenter([coords.lat, coords.lng]);
        setLocatingUser(false);
        setGpsStatusMsg(`Live GPS Connected (±${coords.accuracy}m)`);
        if (gpsStatusTimerRef.current) clearTimeout(gpsStatusTimerRef.current);
        gpsStatusTimerRef.current = setTimeout(() => setGpsStatusMsg(''), 4000);

        // If actively pinning a room (pickerMode or direct room repinning), also drop pin at live GPS
        if (pickerMode || isRepinning) {
          setDroppedPin({ lat: coords.lat, lng: coords.lng });
          if (onLocationSelect) {
            onLocationSelect(coords.lat, coords.lng, null);
          }
          reverseGeocode(coords.lat, coords.lng);
        }
      },
      (err) => {
        console.warn('GPS Error:', err);
        setLocatingUser(false);
        setGpsStatusMsg('GPS permission denied or unavailable');
        if (gpsStatusTimerRef.current) clearTimeout(gpsStatusTimerRef.current);
        gpsStatusTimerRef.current = setTimeout(() => setGpsStatusMsg(''), 4000);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 5000 }
    );
  };

  // Reverse Geocode a pinned location (Fast cached backend proxy with client fallback)
  const reverseGeocode = async (lat, lng) => {
    setFetchingAddress(true);
    try {
      // 1. Try fast cached backend endpoint first
      const apiRes = await fetch(`/api/geocode/reverse?lat=${lat}&lng=${lng}`);
      if (apiRes.ok) {
        const json = await apiRes.json();
        if (json.success && json.data?.formattedAddress) {
          const addr = json.data.formattedAddress;
          setPinAddress(addr);
          if (onLocationSelect) {
            onLocationSelect(lat, lng, addr);
          }
          return;
        }
      }

      // 2. Fallback to direct Nominatim
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`, {
        headers: { 'Accept-Language': 'en' }
      });
      const data = await res.json();
      const addr = data.display_name ? data.display_name.split(',').slice(0, 3).join(', ') : `${lat}, ${lng}`;
      setPinAddress(addr);
      if (onLocationSelect) {
        onLocationSelect(lat, lng, addr);
      }
    } catch {
      const fallback = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
      setPinAddress(fallback);
      if (onLocationSelect) {
        onLocationSelect(lat, lng, fallback);
      }
    } finally {
      setFetchingAddress(false);
    }
  };

  // Handle map click or pin drag to reconfigure GPS coordinates
  const handleMapPin = (lat, lng) => {
    const newCoords = {
      lat: parseFloat(lat.toFixed(5)),
      lng: parseFloat(lng.toFixed(5))
    };
    setDroppedPin(newCoords);
    setRepinError('');
    // Notify parent immediately with coordinates so Save & Sync never misses a quick click before reverse geocode returns
    if (onLocationSelect) {
      onLocationSelect(newCoords.lat, newCoords.lng, null);
    }
    reverseGeocode(newCoords.lat, newCoords.lng);
  };

  // Draggable marker handlers for dropped pin
  const droppedPinEventHandlers = useMemo(
    () => ({
      dragend(e) {
        const marker = e.target;
        if (marker && typeof marker.getLatLng === 'function') {
          const pos = marker.getLatLng();
          handleMapPin(pos.lat, pos.lng);
        }
      }
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [onLocationSelect]
  );

  // Save & Sync direct room re-pin to database
  const handleConfirmRepinSave = async () => {
    if (!repinningRoom || !droppedPin || !onSaveRepin || savingRepin) return;
    setSavingRepin(true);
    setRepinError('');
    try {
      const result = await onSaveRepin(repinningRoom, {
        latitude: droppedPin.lat,
        longitude: droppedPin.lng,
        address: pinAddress.trim() || repinningRoom.address || ''
      });
      if (result && result.success === false) {
        setRepinError(result.message || 'Could not save pinned location.');
      }
    } catch (err) {
      setRepinError(err?.message || 'Error syncing pinned location to database.');
    } finally {
      setSavingRepin(false);
    }
  };

  // Select place from search suggestions
  const handleSelectSearchResult = (item) => {
    const coords = { lat: item.lat, lng: item.lng };
    setMapCenter([item.lat, item.lng]);
    setDroppedPin(coords);
    const cleanAddr = item.formattedAddress || item.displayName.split(',').slice(0, 3).join(', ');
    setPinAddress(cleanAddr);
    setSearchQuery(cleanAddr);
    setShowSuggestions(false);
    if (onLocationSelect) {
      onLocationSelect(item.lat, item.lng, cleanAddr);
    }
  };

  // Search Address / Place API (Fast Backend Proxy with Cache & Nominatim Fallback)
  const handleSearchPlace = async (e) => {
    if (e) {
      e.preventDefault?.();
      e.stopPropagation?.();
    }
    const query = searchQuery.trim();
    if (!query) return;

    setSearchingPlace(true);
    try {
      // 1. Try fast cached backend endpoint first
      const apiRes = await fetch(`/api/geocode/search?q=${encodeURIComponent(query)}`);
      if (apiRes.ok) {
        const json = await apiRes.json();
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          setSearchResults(json.data);
          handleSelectSearchResult(json.data[0]);
          if (json.data.length > 1) {
            setShowSuggestions(true);
          }
          return;
        }
      }

      // 2. Client fallback to Nominatim
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=5`, {
        headers: { 'Accept-Language': 'en' }
      });
      const data = await res.json();
      if (data && data.length > 0) {
        const formatted = data.map(item => ({
          lat: parseFloat(parseFloat(item.lat).toFixed(5)),
          lng: parseFloat(parseFloat(item.lon).toFixed(5)),
          displayName: item.display_name,
          formattedAddress: item.display_name.split(',').slice(0, 3).join(', ')
        }));
        setSearchResults(formatted);
        handleSelectSearchResult(formatted[0]);
        if (formatted.length > 1) {
          setShowSuggestions(true);
        }
      } else {
        alert('No location found matching your search. Try another landmark or street name.');
      }
    } catch (err) {
      console.error('Search error:', err);
      alert('Error connecting to map search service.');
    } finally {
      setSearchingPlace(false);
    }
  };

  // Get Turn-by-turn Navigation & Driving Directions (OSRM API)
  const handleGetDirections = async (destLat, destLng, destTitle = 'Pinned Location', roomId = null) => {
    setLoadingRoute(true);
    setRouteError('');

    // Ensure we have user's GPS origin
    let origin = userLocation;
    if (!origin) {
      try {
        const pos = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            enableHighAccuracy: true,
            timeout: 10000
          });
        });
        origin = {
          lat: parseFloat(pos.coords.latitude.toFixed(5)),
          lng: parseFloat(pos.coords.longitude.toFixed(5)),
          accuracy: Math.round(pos.coords.accuracy)
        };
        setUserLocation(origin);
      } catch (err) {
        setLoadingRoute(false);
        // Direct fallback: launch Google Maps directions URL with destination
        window.open(`https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}&travelmode=driving`, '_blank');
        return;
      }
    }

    try {
      // Connect to Open Source Routing Machine (OSRM) API
      const url = `https://router.project-osrm.org/route/v1/driving/${origin.lng},${origin.lat};${destLng},${destLat}?overview=full&geometries=geojson`;
      const res = await fetch(url);
      const data = await res.json();

      if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
        const route = data.routes[0];
        const latLngs = route.geometry.coordinates.map(coord => [coord[1], coord[0]]);
        const distanceKm = (route.distance / 1000).toFixed(1);
        const durationMin = Math.round(route.duration / 60);

        setActiveRoute({
          roomId,
          coordinates: latLngs,
          distanceKm,
          durationMin,
          destinationName: destTitle,
          destLat,
          destLng,
          userLat: origin.lat,
          userLng: origin.lng
        });
      } else {
        // Fallback to straight line connection
        const dist = calculateGeodesicDistance(origin.lat, origin.lng, destLat, destLng);
        setActiveRoute({
          roomId,
          coordinates: [[origin.lat, origin.lng], [destLat, destLng]],
          distanceKm: dist.toFixed(1),
          durationMin: Math.round(dist * 2),
          destinationName: destTitle,
          destLat,
          destLng,
          userLat: origin.lat,
          userLng: origin.lng
        });
      }
    } catch (err) {
      console.warn('Routing error, falling back to geodesic path:', err);
      const dist = calculateGeodesicDistance(origin.lat, origin.lng, destLat, destLng);
      setActiveRoute({
        roomId,
        coordinates: [[origin.lat, origin.lng], [destLat, destLng]],
        distanceKm: dist.toFixed(1),
        durationMin: Math.round(dist * 2),
        destinationName: destTitle,
        destLat,
        destLng,
        userLat: origin.lat,
        userLng: origin.lng
      });
    } finally {
      setLoadingRoute(false);
    }
  };

  const getGoogleMapsDirectionsUrl = (destLat, destLng, userLat, userLng) => {
    if (userLat && userLng) {
      return `https://www.google.com/maps/dir/?api=1&origin=${userLat},${userLng}&destination=${destLat},${destLng}&travelmode=driving`;
    }
    return `https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}&travelmode=driving`;
  };

  return (
    <div className="isolate z-0 w-full h-full min-h-[400px] relative rounded-2xl overflow-hidden border border-slate-200/90 dark:border-white/[0.1] shadow-lg bg-slate-100 dark:bg-[#0B1120] flex flex-col">
      
      {/* Top Map Action Bar (Centered Search Bar, Right-Aligned GPS & Pin Controls) */}
      <div className="absolute top-3 left-3 right-3 z-[1000] flex flex-col md:flex-row items-center md:justify-end gap-2 pointer-events-none">
        
        {/* Center: Place Search Bar (Shown in Map View, Picker Mode, and Room Repin Mode) */}
        {(!hideSearchWidget || isRepinning) && (
          <div 
            role="search"
            className="pointer-events-auto relative flex flex-col w-[calc(100%-5.5rem)] max-w-xs md:max-w-[270px] lg:max-w-sm md:absolute md:left-1/2 md:-translate-x-1/2 md:top-0"
          >
            <div className="flex items-center bg-white/95 backdrop-blur-md rounded-2xl shadow-md border border-slate-200/90 px-3 py-1.5 w-full">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0 mr-2" />
              <input
                type="text"
                placeholder="Search place, college or area..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (!e.target.value.trim()) {
                    setSearchResults([]);
                    setShowSuggestions(false);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    e.stopPropagation();
                    handleSearchPlace(e);
                  }
                }}
                className="w-full text-xs bg-transparent outline-none text-slate-800 placeholder:text-slate-400 font-medium"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchResults([]);
                    setShowSuggestions(false);
                  }}
                  className="text-slate-400 hover:text-slate-600 text-xs mr-1 cursor-pointer"
                >
                  ×
                </button>
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleSearchPlace(e);
                }}
                disabled={searchingPlace}
                className="p-1 px-2.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs font-bold transition-all cursor-pointer disabled:opacity-50 shrink-0 flex items-center gap-1"
                title="Search place on map"
              >
                {searchingPlace ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : 'Find'}
              </button>
            </div>

            {/* Search Suggestions Dropdown */}
            {showSuggestions && searchResults.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-1 bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden z-[1100] max-h-48 overflow-y-auto divide-y divide-slate-100">
                {searchResults.map((item, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSelectSearchResult(item)}
                    className="w-full text-left px-3 py-2 text-xs hover:bg-blue-50 flex flex-col gap-0.5 transition-colors cursor-pointer"
                  >
                    <span className="font-bold text-slate-900 truncate">
                      {item.formattedAddress || item.displayName.split(',')[0]}
                    </span>
                    <span className="text-[10px] text-slate-500 truncate">
                      {item.displayName}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Right: GPS Controls */}
        <div className="pointer-events-auto flex items-center gap-1.5 self-end md:self-auto md:ml-auto">
          
          {/* Connect GPS Button */}
          <button
            type="button"
            onClick={handleConnectGPS}
            disabled={locatingUser}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-2xl text-xs font-bold shadow-md transition-all cursor-pointer ${
              userLocation 
                ? 'bg-blue-600 text-white shadow-blue-500/30 ring-2 ring-blue-400' 
                : 'bg-white/95 hover:bg-white text-slate-800 border border-slate-200/90'
            }`}
            title="Connect Live GPS Position"
          >
            <LocateFixed className={`w-3.5 h-3.5 ${locatingUser ? 'animate-spin text-blue-400' : userLocation ? 'text-white' : 'text-blue-600'}`} />
            <span>{locatingUser ? 'Connecting...' : userLocation ? 'GPS Live' : 'Connect GPS'}</span>
          </button>

          {/* Toggle Pin Location Mode (if not already in pickerMode) */}
          {!pickerMode && (
            <button
              type="button"
              onClick={() => {
                if (isRepinning && onCancelRepin) {
                  onCancelRepin();
                } else if (!pinModeActive && selectedRoom && canManageRoom && canManageRoom(selectedRoom) && onStartRepin) {
                  onStartRepin(selectedRoom);
                } else {
                  setPinModeActive(!pinModeActive);
                }
              }}
              className={`inline-flex items-center gap-1 px-3 py-2 rounded-2xl text-xs font-bold shadow-md transition-all cursor-pointer ${
                isRepinning || pinModeActive 
                  ? 'bg-red-600 text-white shadow-red-500/30' 
                  : 'bg-white/95 hover:bg-white text-slate-700 border border-slate-200/90'
              }`}
              title={
                isRepinning
                  ? 'Exit room GPS re-pin mode'
                  : selectedRoom && canManageRoom && canManageRoom(selectedRoom)
                  ? `Re-pin GPS location for ${selectedRoom.title}`
                  : 'Click on the map to pin any location'
              }
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>
                {isRepinning
                  ? 'Cancel Pin'
                  : pinModeActive
                  ? 'Pinning Active'
                  : selectedRoom && canManageRoom && canManageRoom(selectedRoom)
                  ? 'Re-pin Room'
                  : 'Pin Location'}
              </span>
            </button>
          )}

        </div>
      </div>

      {/* GPS Status Message Badge */}
      {gpsStatusMsg && (
        <div className="absolute top-16 left-1/2 -translate-x-1/2 z-[1000] bg-slate-900/90 text-white text-[11px] font-bold px-3 py-1 rounded-full shadow-lg border border-slate-700 animate-in fade-in">
          {gpsStatusMsg}
        </div>
      )}

      {/* Direct Room GPS Re-Pin Save & Sync Bar */}
      {isRepinning && droppedPin && (
        <div className="absolute bottom-3 inset-x-3 z-[1000] bg-slate-950/95 text-white p-3 sm:p-3.5 rounded-2xl shadow-2xl border border-emerald-500/50 backdrop-blur-md space-y-2.5 animate-in slide-in-from-bottom duration-200">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-500/20 text-red-300 border border-red-400/40 text-[10px] font-extrabold uppercase tracking-wider">
                  <MapPin className="w-3 h-3" /> Pinning Room GPS
                </span>
                <span className="text-xs font-black text-white truncate">{repinningRoom.title}</span>
              </div>
              <p className="text-[11px] text-slate-300 mt-0.5">
                Click anywhere on the map or drag the red pin, then click <strong className="text-emerald-300">Save &amp; Sync</strong>.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onCancelRepin && onCancelRepin()}
              disabled={savingRepin}
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer shrink-0 disabled:opacity-40"
              title="Cancel re-pinning"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
            <div className="sm:col-span-7 flex flex-col gap-1">
              <input
                type="text"
                value={pinAddress}
                onChange={(e) => setPinAddress(e.target.value)}
                placeholder={fetchingAddress ? 'Resolving street address...' : 'Street address / landmark'}
                className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-400 outline-none focus:border-emerald-400"
              />
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-mono text-slate-400">
                <span>
                  New GPS: <strong className="text-emerald-300">{droppedPin.lat.toFixed(5)}, {droppedPin.lng.toFixed(5)}</strong>
                </span>
                {fetchingAddress && (
                  <span className="inline-flex items-center gap-1 text-sky-300">
                    <Loader2 className="w-2.5 h-2.5 animate-spin" /> Looking up address...
                  </span>
                )}
              </div>
            </div>

            <div className="sm:col-span-5 flex items-center justify-end gap-1.5">
              <a
                href={getGoogleMapsDirectionsUrl(droppedPin.lat, droppedPin.lng, userLocation?.lat, userLocation?.lng)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 text-[11px] font-bold transition-colors shrink-0"
                title="Preview Google Maps Directions to this newly pinned location"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>Directions</span>
              </a>
              <button
                type="button"
                onClick={handleConfirmRepinSave}
                disabled={savingRepin}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shadow-md shadow-emerald-600/30 transition-all cursor-pointer disabled:opacity-50 shrink-0"
              >
                {savingRepin ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Syncing...</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Save &amp; Sync</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {repinError && (
            <div className="flex items-center gap-1.5 text-[11px] text-rose-300 bg-rose-950/60 border border-rose-500/40 px-2.5 py-1.5 rounded-lg">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{repinError}</span>
            </div>
          )}
        </div>
      )}

      {/* Turn-by-Turn Route Navigation HUD Bar (when route active) */}
      {activeRoute && !isRepinning && (
        <div className="absolute bottom-4 inset-x-4 z-[1000] bg-slate-950/95 text-white p-3 sm:p-4 rounded-3xl shadow-2xl border border-blue-500/50 backdrop-blur-md animate-in slide-in-from-bottom duration-300">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-blue-600 flex items-center justify-center text-white font-black shrink-0 shadow-md shadow-blue-500/40">
                <Navigation className="w-5 h-5 animate-pulse" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-black text-white tracking-tight">
                    {activeRoute.distanceKm} km
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-blue-500/30 text-blue-300 border border-blue-400/40">
                    ⏱️ ~{activeRoute.durationMin} mins drive
                  </span>
                  <span className="hidden sm:inline text-xs text-slate-400">
                    (~{Math.round(activeRoute.distanceKm * 12)} mins walk)
                  </span>
                </div>
                <p className="text-xs text-slate-300 truncate max-w-sm sm:max-w-md mt-0.5">
                  Destination: <strong className="text-white">{activeRoute.destinationName}</strong>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center">
              <a
                href={getGoogleMapsDirectionsUrl(activeRoute.destLat, activeRoute.destLng, activeRoute.userLat, activeRoute.userLng)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs rounded-xl shadow-md transition-all cursor-pointer"
                title="Launch Google Maps Live Navigation"
              >
                <Compass className="w-4 h-4" />
                <span>Start Turn-by-Turn GPS</span>
                <ExternalLink className="w-3 h-3 ml-0.5" />
              </a>

              <button
                type="button"
                onClick={() => setActiveRoute(null)}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
                title="Clear route"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Interactive Leaflet Map */}
      <MapContainer
        center={mapCenter}
        zoom={13}
        scrollWheelZoom={true}
        className="w-full h-full flex-1"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <ChangeView center={mapCenter} zoom={pickerMode || isRepinning ? 15 : selectedRoom ? 15 : 13} />
        {activeRoute && <RouteFitBounds coordinates={activeRoute.coordinates} />}

        {/* Map Click Handler for Pinning */}
        <MapClickHandler 
          active={pickerMode || pinModeActive} 
          onLocationSelect={handleMapPin} 
        />

        {/* 1. Live User GPS Position Marker & Accuracy Circle */}
        {userLocation && (
          <>
            <Circle
              center={[userLocation.lat, userLocation.lng]}
              radius={userLocation.accuracy || 40}
              pathOptions={{
                color: '#3b82f6',
                fillColor: '#60a5fa',
                fillOpacity: 0.18,
                weight: 1.5
              }}
            />
            <Marker
              position={[userLocation.lat, userLocation.lng]}
              icon={createUserLocationIcon()}
            >
              <Popup>
                <div className="p-1 text-xs space-y-1">
                  <div className="font-extrabold text-blue-700 flex items-center gap-1">
                    <LocateFixed className="w-3.5 h-3.5" /> Your Current GPS Position
                  </div>
                  <div className="font-mono text-[11px] text-slate-600">
                    {userLocation.lat.toFixed(5)}, {userLocation.lng.toFixed(5)}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Satellite Accuracy: ±{userLocation.accuracy || 20}m
                  </div>
                </div>
              </Popup>
            </Marker>
          </>
        )}

        {/* 2. Custom Dropped Pin Marker (Draggable for exact building placement) */}
        {droppedPin && (
          <Marker
            position={[droppedPin.lat, droppedPin.lng]}
            icon={createCustomPinIcon()}
            draggable={pickerMode || isRepinning || pinModeActive}
            eventHandlers={droppedPinEventHandlers}
          >
            <Popup>
              <div className="p-1.5 space-y-2 text-xs min-w-[200px]">
                <div className="font-bold text-red-700 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" /> {isRepinning ? `New Pin: ${repinningRoom.title}` : 'Pinned Location'}
                </div>

                <p className="text-slate-800 text-[11px] font-medium leading-snug">
                  {fetchingAddress ? 'Looking up street address...' : (pinAddress || 'GPS Location Pin (drag pin or click map to adjust)')}
                </p>

                <div className="font-mono text-[10px] text-slate-500 bg-slate-50 p-1 rounded border border-slate-200">
                  {droppedPin.lat.toFixed(5)}, {droppedPin.lng.toFixed(5)}
                </div>

                <div className="pt-1 flex flex-col gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleGetDirections(droppedPin.lat, droppedPin.lng, isRepinning ? repinningRoom.title : (pinAddress || 'Pinned Location'))}
                    disabled={loadingRoute}
                    className="w-full py-1.5 px-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer transition-all disabled:opacity-50"
                  >
                    <Route className="w-3 h-3" />
                    <span>{loadingRoute ? 'Routing...' : 'Get Directions'}</span>
                  </button>

                  <a
                    href={getGoogleMapsDirectionsUrl(droppedPin.lat, droppedPin.lng, userLocation?.lat, userLocation?.lng)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-1.5 px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold text-[11px] flex items-center justify-center gap-1 cursor-pointer transition-all"
                  >
                    <ExternalLink className="w-3 h-3" />
                    <span>Open in Google Maps</span>
                  </a>
                </div>
              </div>
            </Popup>
          </Marker>
        )}

        {/* 3. Navigation Route Polyline */}
        {activeRoute && (
          <Polyline
            positions={activeRoute.coordinates}
            pathOptions={{
              color: '#2563eb',
              weight: 5.5,
              opacity: 0.9,
              lineCap: 'round',
              lineJoin: 'round'
            }}
          />
        )}

        {/* 4. Room Listing Pins */}
        {!pickerMode && rooms.map((room) => {
          const lat = Number(room.latitude);
          const lng = Number(room.longitude);
          if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
          // While re-pinning this specific room, the draggable red pin represents its live position
          if (repinningRoom && repinningRoom.id === room.id) return null;
          const isSelected = selectedRoom?.id === room.id;
          const canRepinThisRoom = Boolean(canManageRoom && canManageRoom(room) && onStartRepin);

          return (
            <Marker
              key={`${room.id}-${lat}-${lng}`}
              position={[lat, lng]}
              icon={createPriceIcon(room.rentAmount, room.priceGroup, isSelected)}
              eventHandlers={{
                click: () => onSelectRoom && onSelectRoom(room)
              }}
            >
              <Popup className="custom-popup">
                <div className="w-60 p-1">
                  {room.images && room.images[0] && (
                    <img 
                      src={room.images[0]} 
                      alt={room.title}
                      className="w-full h-24 object-cover rounded-lg mb-2" 
                    />
                  )}
                  <h4 className="font-bold text-slate-900 text-xs line-clamp-1 mb-0.5">
                    {room.title}
                  </h4>
                  {room.address && (
                    <p className="text-[10px] text-slate-500 truncate mb-1 flex items-center gap-0.5">
                      <MapPin className="w-3 h-3 text-blue-600 shrink-0" /> {room.address}
                    </p>
                  )}
                  <p className="text-[9.5px] font-mono text-slate-400 mb-1.5">
                    GPS: {lat.toFixed(5)}, {lng.toFixed(5)}
                  </p>

                  <div className="flex items-center justify-between text-xs mb-2 bg-slate-50 p-1.5 rounded-lg border border-slate-200/60">
                    <span className="font-extrabold text-blue-600">
                      ₹{Number(room.rentAmount).toLocaleString()}/mo
                    </span>
                    <span className="text-[10px] font-semibold text-amber-800 bg-amber-100/80 px-1 py-0.5 rounded">
                      ⚡ ₹{room.electricityPerUnit}/unit
                    </span>
                  </div>

                  {/* Directions & Navigation Action Button */}
                  <div className="mb-1.5">
                    <button
                      type="button"
                      onClick={() => handleGetDirections(lat, lng, room.title, room.id)}
                      disabled={loadingRoute}
                      className="w-full py-1.5 px-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] flex items-center justify-center gap-1 shadow-xs cursor-pointer transition-all disabled:opacity-50"
                    >
                      <Route className="w-3.5 h-3.5" />
                      <span>{loadingRoute ? 'Calculating Route...' : 'Get Directions from My GPS'}</span>
                    </button>
                  </div>

                  {canRepinThisRoom && (
                    <div className="mb-1.5">
                      <button
                        type="button"
                        onClick={() => onStartRepin(room)}
                        className="w-full py-1.5 px-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer transition-all"
                      >
                        <MapPin className="w-3.5 h-3.5" />
                        <span>Re-pin Room GPS Location</span>
                      </button>
                    </div>
                  )}

                  <div className="flex items-center gap-1.5">
                    {room.videoUrl && (
                      <button
                        onClick={() => onWatchVideo && onWatchVideo(room)}
                        className="flex-1 bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-semibold py-1 px-2 rounded-md flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Video className="w-3 h-3" /> Tour Video
                      </button>
                    )}
                    <a
                      href={getGoogleMapsDirectionsUrl(lat, lng, userLocation?.lat, userLocation?.lng)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold py-1 px-2 rounded-md flex items-center justify-center gap-1 cursor-pointer"
                      title="Open in Google Maps"
                    >
                      <ExternalLink className="w-3 h-3" /> Maps
                    </a>
                  </div>
                </div>
              </Popup>
            </Marker>
          );
        })}

      </MapContainer>

      {/* Floating Bottom Status Pill */}
      {!pickerMode && !isRepinning && (
        <div className="absolute bottom-3 left-3 z-[900] bg-white/90 backdrop-blur-md px-3 py-1 rounded-xl border border-slate-200/90 shadow-sm flex items-center gap-2 text-[11px] text-slate-600">
          <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
          <span>{rooms.length} Verified Houses Pinned</span>
          {pinModeActive && (
            <span className="text-red-600 font-bold border-l pl-2 border-slate-300">
              Click map to drop pin
            </span>
          )}
        </div>
      )}

      {pickerMode && (
        <div className="absolute bottom-2.5 left-2.5 z-[900] bg-slate-900/85 text-white backdrop-blur-md px-2.5 py-1 rounded-lg border border-white/15 shadow-sm flex items-center gap-1.5 text-[10.5px] font-semibold pointer-events-none">
          <MapPin className="w-3 h-3 text-red-400 shrink-0" />
          <span>Click map or drag red pin to set room GPS</span>
        </div>
      )}

    </div>
  );
}

export default memo(MapView);

