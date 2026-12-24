import React, { useState, useEffect, useCallback } from 'react';
import { 
  X, 
  Building2, 
  MapPin, 
  Phone, 
  Zap, 
  Wind, 
  Flame, 
  Check, 
  Video, 
  ExternalLink,
  Save,
  AlertCircle,
  LocateFixed,
  Loader2,
  Compass,
  RotateCcw
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import ModalPortal from './ModalPortal';
import MapView from './MapView';
import { invalidateListingsCache } from '../utils/cacheInvalidation';

// Quick Area Previews for fast one-click location setting
const QUICK_LOCATIONS = [
  { label: 'Law Gate (LPU)', address: 'Law Gate, Near LPU Campus, Phagwara, Punjab', lat: 31.2536, lng: 75.7037 },
  { label: 'Miherwa', address: 'Miherwa Road, Near LPU Gate, Phagwara, Punjab', lat: 31.2580, lng: 75.6980 },
  { label: 'Green Valley', address: 'Green Valley Enclave, Near University Ring Road', lat: 31.2510, lng: 75.7090 },
  { label: 'CT University', address: 'CT University Campus Vicinity, Jalandhar Road', lat: 31.2290, lng: 75.7650 },
  { label: 'Ramamandi', address: 'Ramamandi, Jalandhar Cantt, Punjab', lat: 31.3120, lng: 75.6150 }
];

const parseCoord = (value, fallback) => {
  const num = parseFloat(value);
  return Number.isFinite(num) ? num : fallback;
};

export default function EditRoomModal({ isOpen, onClose, room, onRoomUpdated, tier = 'base' }) {
  const { token } = useAuth();

  const [title, setTitle] = useState('');
  const [rentAmount, setRentAmount] = useState('');
  const [electricityPerUnit, setElectricityPerUnit] = useState('8');
  const [status, setStatus] = useState('available');
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState('31.2536');
  const [longitude, setLongitude] = useState('75.7037');
  const [description, setDescription] = useState('');
  const [landlordName, setLandlordName] = useState('');
  const [landlordPhone, setLandlordPhone] = useState('');
  const [landlordAtPG, setLandlordAtPG] = useState(false);
  const [acRoom, setAcRoom] = useState(false);
  const [waterGeyser, setWaterGeyser] = useState(false);
  const [electricityBackup, setElectricityBackup] = useState(false);
  const [priceGroup, setPriceGroup] = useState('standard');
  const [customCategories, setCustomCategories] = useState('');

  const [fetchingAddress, setFetchingAddress] = useState(false);
  const [searchingAddress, setSearchingAddress] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Hydrate / reset form whenever the target room changes or modal re-opens
  useEffect(() => {
    if (!isOpen || !room) return;
    setTitle(room.title || '');
    setRentAmount(room.rentAmount !== undefined && room.rentAmount !== null ? String(room.rentAmount) : '');
    setElectricityPerUnit(
      room.electricityPerUnit !== undefined && room.electricityPerUnit !== null
        ? String(room.electricityPerUnit)
        : '8'
    );
    const derivedStatus = room.isBooked && (!room.status || room.status === 'available')
      ? 'occupied'
      : (room.status || 'available');
    setStatus(derivedStatus);
    setAddress(room.address || '');
    setLatitude(String(parseCoord(room.latitude, 31.2536)));
    setLongitude(String(parseCoord(room.longitude, 75.7037)));
    setDescription(room.description || '');
    setLandlordName(room.landlordName || '');
    setLandlordPhone(room.landlordPhone || '');
    setLandlordAtPG(Boolean(room.landlordAtPG));
    setAcRoom(Boolean(room.acRoom));
    setWaterGeyser(Boolean(room.waterGeyser));
    setElectricityBackup(Boolean(room.electricityBackup));
    setPriceGroup(room.priceGroup === 'premium' ? 'premium' : 'standard');
    setCustomCategories(
      Array.isArray(room.customCategories) ? room.customCategories.join(', ') : ''
    );
    setErrorMsg('');
    setSuccessMsg('');
  }, [isOpen, room]);

  // Reverse geocoding helper for "Use My GPS"
  const fetchAddressForCoords = useCallback(async (lat, lng) => {
    setFetchingAddress(true);
    try {
      const apiRes = await fetch(`/api/geocode/reverse?lat=${lat}&lng=${lng}`);
      if (apiRes.ok) {
        const json = await apiRes.json();
        if (json.success && json.data?.formattedAddress) {
          setAddress(json.data.formattedAddress);
          return;
        }
      }

      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`, {
        headers: { 'Accept-Language': 'en' }
      });
      if (res.ok) {
        const data = await res.json();
        if (data?.display_name) {
          const road = data.address?.road || data.address?.pedestrian || data.address?.neighbourhood || '';
          const suburb = data.address?.suburb || data.address?.city_district || data.address?.residential || '';
          const city = data.address?.city || data.address?.town || data.address?.county || '';
          const cleanAddr = [road, suburb, city].filter(Boolean).join(', ');
          setAddress(cleanAddr || data.display_name);
        }
      }
    } catch (err) {
      console.warn('Reverse geocoding error:', err);
    } finally {
      setFetchingAddress(false);
    }
  }, []);

  // Handle interactive map pin click, pin drag, map search, or map Connect GPS
  const handleMapLocationSelect = useCallback((lat, lng, resolvedAddr) => {
    const rLat = parseFloat(Number(lat).toFixed(5));
    const rLng = parseFloat(Number(lng).toFixed(5));
    if (Number.isFinite(rLat)) setLatitude(String(rLat));
    if (Number.isFinite(rLng)) setLongitude(String(rLng));
    if (typeof resolvedAddr === 'string' && resolvedAddr.trim()) {
      setAddress(resolvedAddr.trim());
    }
  }, []);

  // Quick-set campus / landmark location
  const handleApplyLocation = (loc) => {
    setAddress(loc.address);
    setLatitude(String(loc.lat));
    setLongitude(String(loc.lng));
  };

  // Reset GPS pin back to the room's currently saved database location
  const handleResetPinToSaved = () => {
    if (!room) return;
    setLatitude(String(parseCoord(room.latitude, 31.2536)));
    setLongitude(String(parseCoord(room.longitude, 75.7037)));
    setAddress(room.address || '');
  };

  // Capture device live GPS position
  const handleGetCurrentLocation = () => {
    if (!('geolocation' in navigator)) {
      setErrorMsg('GPS Geolocation is not supported by your browser.');
      return;
    }
    setFetchingAddress(true);
    setErrorMsg('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = parseFloat(pos.coords.latitude.toFixed(5));
        const lng = parseFloat(pos.coords.longitude.toFixed(5));
        setLatitude(String(lat));
        setLongitude(String(lng));
        fetchAddressForCoords(lat, lng);
      },
      (err) => {
        console.warn('Geolocation error:', err);
        setFetchingAddress(false);
        setErrorMsg('Could not access current GPS location. Please allow location permission or click directly on the map.');
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 15000 }
    );
  };

  // Geocode typed street address and move pin on map
  const handleLocateTypedAddress = async () => {
    const query = address.trim();
    if (!query) return;
    setSearchingAddress(true);
    setErrorMsg('');
    try {
      const apiRes = await fetch(`/api/geocode/search?q=${encodeURIComponent(query)}`);
      if (apiRes.ok) {
        const json = await apiRes.json();
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          const item = json.data[0];
          setLatitude(String(item.lat));
          setLongitude(String(item.lng));
          if (item.formattedAddress) {
            setAddress(item.formattedAddress);
          }
          return;
        }
      }

      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`, {
        headers: { 'Accept-Language': 'en' }
      });
      const data = await res.json();
      if (data && data.length > 0) {
        const item = data[0];
        setLatitude(String(parseFloat(parseFloat(item.lat).toFixed(5))));
        setLongitude(String(parseFloat(parseFloat(item.lon).toFixed(5))));
      } else {
        setErrorMsg('Could not locate that address on the map. Try another landmark or click directly on the map.');
      }
    } catch (err) {
      console.warn('Geocoding error:', err);
      setErrorMsg('Error searching address. You can still pin directly on the map.');
    } finally {
      setSearchingAddress(false);
    }
  };

  if (!isOpen || !room) return null;

  const parsedLat = parseCoord(latitude, parseCoord(room.latitude, 31.2536));
  const parsedLng = parseCoord(longitude, parseCoord(room.longitude, 75.7037));
  const origLat = parseCoord(room.latitude, 31.2536);
  const origLng = parseCoord(room.longitude, 75.7037);
  const hasLocationChanged =
    Math.abs(parsedLat - origLat) > 0.00001 || Math.abs(parsedLng - origLng) > 0.00001;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setErrorMsg('Room Title is required.');
      return;
    }

    const parsedRent = Number(rentAmount);
    if (!Number.isFinite(parsedRent) || parsedRent <= 0) {
      setErrorMsg('Please enter a valid monthly rent amount.');
      return;
    }

    const parsedElec = electricityPerUnit === '' ? 0 : parseFloat(electricityPerUnit);
    if (!Number.isFinite(parsedElec) || parsedElec < 0) {
      setErrorMsg('Electricity rate must be 0 or greater.');
      return;
    }

    const submitLat = parseFloat(latitude);
    const submitLng = parseFloat(longitude);
    if (!Number.isFinite(submitLat) || submitLat < -90 || submitLat > 90) {
      setErrorMsg('Please provide a valid Latitude between -90 and 90 (or pin on the map).');
      return;
    }
    if (!Number.isFinite(submitLng) || submitLng < -180 || submitLng > 180) {
      setErrorMsg('Please provide a valid Longitude between -180 and 180 (or pin on the map).');
      return;
    }

    setIsSubmitting(true);

    try {
      const parsedCategories = customCategories
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const payload = {
        title: trimmedTitle,
        description: description.trim(),
        rentAmount: parsedRent,
        electricityPerUnit: parsedElec,
        priceGroup,
        status,
        address: address.trim(),
        latitude: parseFloat(submitLat.toFixed(6)),
        longitude: parseFloat(submitLng.toFixed(6)),
        landlordName: landlordName.trim(),
        landlordPhone: landlordPhone.trim(),
        landlordAtPG,
        acRoom,
        waterGeyser,
        electricityBackup,
        customCategories: parsedCategories
      };

      const headers = {
        'Content-Type': 'application/json'
      };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }

      const res = await fetch(`/api/listings/${room.id}`, {
        method: 'PUT',
        cache: 'no-store',
        headers,
        body: JSON.stringify(payload)
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.data) {
        await invalidateListingsCache();
        setSuccessMsg('Changes saved and synced to database!');
        if (onRoomUpdated) {
          onRoomUpdated(data.data);
        }
        setTimeout(() => {
          onClose();
        }, 700);
      } else {
        setErrorMsg(data.message || `Failed to save room details (HTTP ${res.status}).`);
      }
    } catch (err) {
      console.error('EditRoomModal save error:', err);
      setErrorMsg('Error connecting to server. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalPortal isOpen={isOpen && Boolean(room)} tier={tier} onClose={onClose} closeOnEscape={!isSubmitting}>
      <div
        style={{ colorScheme: 'light' }}
        onClick={(e) => {
          e.stopPropagation();
          if (e.target === e.currentTarget && !isSubmitting) onClose();
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Edit Room Details"
        className="fixed inset-0 h-[100dvh] min-h-[100dvh] overflow-y-auto bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-6 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(0.5rem+env(safe-area-inset-bottom))]"
      >
        <div className="bg-white text-slate-900 rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-3xl overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200 my-auto">
        
        {/* Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-3 min-w-0">
            <div className="h-10 w-10 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center shadow-xs shrink-0">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                Edit Room Details &amp; Labeling
              </h2>
              <p className="text-xs text-slate-500 truncate">
                ID: <span className="font-mono text-slate-700 font-semibold">{room.id}</span>
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-200/60 rounded-xl transition-all cursor-pointer shrink-0 disabled:opacity-40"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form
          onSubmit={handleSubmit}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && e.target.tagName === 'INPUT') {
              e.preventDefault();
            }
          }}
          className="p-4 sm:p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-5 sm:space-y-6 max-h-[82dvh] overflow-y-auto overflow-x-hidden"
        >
          
          {errorMsg && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-2xl flex items-center gap-2.5 text-xs text-red-700 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center gap-2.5 text-xs text-emerald-800 font-bold">
              <Check className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Section 0: Media Previews (Read-only reference) */}
          <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 space-y-3">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Video className="w-4 h-4 text-blue-600" />
              <span>Associated Cloudinary Media</span>
            </h3>
            
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 items-center">
              {/* Cover Photo */}
              <div className="flex flex-col items-center">
                <span className="text-[10px] font-bold text-slate-500 mb-1">Cover Photo</span>
                {room.images && room.images[0] ? (
                  <img
                    src={room.images[0]}
                    alt="Cover"
                    className="w-full h-20 rounded-xl object-cover border border-slate-200 shadow-xs"
                  />
                ) : (
                  <div className="w-full h-20 rounded-xl bg-slate-200 flex items-center justify-center text-[10px] text-slate-400 font-medium">
                    No Image
                  </div>
                )}
              </div>

              {/* Video 1: Sleeping */}
              <div className="flex flex-col items-center bg-white p-2.5 rounded-xl border border-slate-200/80 text-center">
                <span className="text-[10px] font-bold text-slate-700">🛌 Sleeping Room</span>
                <span className="text-[9px] text-slate-400 font-mono mb-2">Root Node</span>
                {room.videoTree?.root?.url ? (
                  <a
                    href={room.videoTree.root.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 text-blue-700 text-[10px] font-bold hover:bg-blue-100 transition-colors"
                  >
                    <span>View Video</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                ) : (
                  <span className="text-[10px] text-slate-400 italic">None</span>
                )}
              </div>

              {/* Video 2: Kitchen */}
              <div className="flex flex-col items-center bg-white p-2.5 rounded-xl border border-slate-200/80 text-center">
                <span className="text-[10px] font-bold text-slate-700">🍳 Kitchen</span>
                <span className="text-[9px] text-slate-400 font-mono mb-2">Left Subtree</span>
                {room.videoTree?.left?.url ? (
                  <a
                    href={room.videoTree.left.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 text-blue-700 text-[10px] font-bold hover:bg-blue-100 transition-colors"
                  >
                    <span>View Video</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                ) : (
                  <span className="text-[10px] text-slate-400 italic">None</span>
                )}
              </div>

              {/* Video 3: Washing */}
              <div className="flex flex-col items-center bg-white p-2.5 rounded-xl border border-slate-200/80 text-center">
                <span className="text-[10px] font-bold text-slate-700">🚿 Washing Room</span>
                <span className="text-[9px] text-slate-400 font-mono mb-2">Right Subtree</span>
                {room.videoTree?.right?.url ? (
                  <a
                    href={room.videoTree.right.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-blue-50 text-blue-700 text-[10px] font-bold hover:bg-blue-100 transition-colors"
                  >
                    <span>View Video</span>
                    <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                ) : (
                  <span className="text-[10px] text-slate-400 italic">None</span>
                )}
              </div>
            </div>
          </div>

          {/* Section 1: Basic Room Information */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              1. Title &amp; Pricing Details
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Room Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Law Gate Comfort AC Studio"
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 outline-none focus:bg-white focus:border-blue-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Monthly Rent (₹) *
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs font-bold">₹</span>
                  <input
                    type="number"
                    step="any"
                    min="1"
                    required
                    value={rentAmount}
                    onChange={(e) => setRentAmount(e.target.value)}
                    placeholder="e.g. 6500"
                    className="w-full min-h-[44px] pl-7 pr-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 outline-none focus:bg-white focus:border-blue-500 transition-all"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Electricity Rate (₹/unit)
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={electricityPerUnit}
                  onChange={(e) => setElectricityPerUnit(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 outline-none focus:bg-white focus:border-blue-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Price Group
                </label>
                <select
                  value={priceGroup}
                  onChange={(e) => setPriceGroup(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:bg-white focus:border-blue-500 cursor-pointer"
                >
                  <option value="standard">Standard PG (≤ ₹8,000)</option>
                  <option value="premium">Comfort / AC (&gt; ₹8,000)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Availability Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 outline-none focus:bg-white focus:border-blue-500 cursor-pointer"
                >
                  <option value="available">🟢 Available</option>
                  <option value="occupied">🔴 Booked / Occupied</option>
                  <option value="reserved">🟡 Reserved</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Room Description
              </label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Details about ventilation, study table, balcony, or quiet neighborhood..."
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 outline-none focus:bg-white focus:border-blue-500 transition-all resize-none"
              />
            </div>
          </div>

          {/* Section 2: Address & Interactive GPS Pin on Map */}
          <div className="p-3.5 sm:p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                  <span>2. Address &amp; GPS Pin Location (LPU Campus / Area)</span>
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Click anywhere on the map or drag the red pin to reconfigure this room&apos;s GPS destination.
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {hasLocationChanged && (
                  <button
                    type="button"
                    onClick={handleResetPinToSaved}
                    className="min-h-[38px] inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-bold transition-colors cursor-pointer"
                    title="Revert GPS pin back to currently saved database coordinates"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Pin</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleGetCurrentLocation}
                  disabled={fetchingAddress}
                  className="min-h-[38px] inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[11px] font-bold cursor-pointer transition-colors disabled:opacity-50"
                >
                  {fetchingAddress ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <LocateFixed className="w-3.5 h-3.5" />
                  )}
                  <span>My GPS</span>
                </button>
              </div>
            </div>

            {/* Quick area buttons */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] text-slate-400 font-bold uppercase">Quick Set:</span>
              {QUICK_LOCATIONS.map((loc) => (
                <button
                  key={loc.label}
                  type="button"
                  onClick={() => handleApplyLocation(loc)}
                  className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-semibold border border-blue-200 transition-all cursor-pointer"
                >
                  {loc.label}
                </button>
              ))}
            </div>

            {/* Street address input + Locate on Map */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700">
                  Complete Street Address
                </label>
                {(fetchingAddress || searchingAddress) && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-blue-600 font-semibold">
                    <Loader2 className="w-3 h-3 animate-spin" />
                    {searchingAddress ? 'Locating on map...' : 'Resolving street name...'}
                  </span>
                )}
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      e.stopPropagation();
                      handleLocateTypedAddress();
                    }
                  }}
                  placeholder="e.g. Street 4, Law Gate, Near LPU Gate 1"
                  className="flex-1 min-w-0 min-h-[42px] px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs font-medium text-slate-900 outline-none focus:border-blue-500 transition-all"
                />
                <button
                  type="button"
                  onClick={handleLocateTypedAddress}
                  disabled={searchingAddress || !address.trim()}
                  className="min-h-[42px] px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
                  title="Find and pin this address on the map below"
                >
                  {searchingAddress ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <MapPin className="w-3.5 h-3.5" />
                  )}
                  <span>Locate on Map</span>
                </button>
              </div>
            </div>

            {/* Interactive Pin Picker Map */}
            <div className="h-64 sm:h-72 w-full rounded-2xl overflow-hidden border border-slate-200 shadow-inner bg-white">
              <MapView
                pickerMode={true}
                pickerLocation={{ lat: parsedLat, lng: parsedLng }}
                onLocationSelect={handleMapLocationSelect}
              />
            </div>

            {/* Live GPS Coordinates + Directions Destination Preview */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Latitude</label>
                <input
                  type="number"
                  step="any"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono text-slate-800 outline-none focus:border-blue-500"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-500 mb-1">Longitude</label>
                <input
                  type="number"
                  step="any"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-mono text-slate-800 outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className={`p-2.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-[11px] ${
              hasLocationChanged
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-white border-slate-200 text-slate-600'
            }`}>
              <div className="flex items-center gap-1.5 min-w-0">
                <MapPin className={`w-3.5 h-3.5 shrink-0 ${hasLocationChanged ? 'text-emerald-600' : 'text-blue-600'}`} />
                <span className="truncate">
                  {hasLocationChanged ? (
                    <>
                      <strong>New GPS Pin Ready:</strong>{' '}
                      <span className="font-mono">{parsedLat.toFixed(5)}, {parsedLng.toFixed(5)}</span>
                      <span className="text-emerald-700"> (click Save &amp; Sync to apply)</span>
                    </>
                  ) : (
                    <>
                      Current GPS Destination:{' '}
                      <strong className="font-mono">{parsedLat.toFixed(5)}, {parsedLng.toFixed(5)}</strong>
                    </>
                  )}
                </span>
              </div>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${parsedLat},${parsedLng}&travelmode=driving`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors shrink-0"
                title="Preview Google Maps Directions to these pinned coordinates"
              >
                <Compass className="w-3 h-3" />
                <span>Preview Directions</span>
                <ExternalLink className="w-2.5 h-2.5" />
              </a>
            </div>
          </div>

          {/* Section 3: Landlord Contact Info */}
          <div className="space-y-4">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
              <Phone className="w-3.5 h-3.5 text-emerald-600" />
              <span>3. Landlord Contact Details</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Landlord Name
                </label>
                <input
                  type="text"
                  value={landlordName}
                  onChange={(e) => setLandlordName(e.target.value)}
                  placeholder="e.g. Mr. Sharma"
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 outline-none focus:bg-white focus:border-blue-500 transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Landlord WhatsApp / Phone Number
                </label>
                <input
                  type="text"
                  value={landlordPhone}
                  onChange={(e) => setLandlordPhone(e.target.value)}
                  placeholder="e.g. +91 9041543868"
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 outline-none focus:bg-white focus:border-blue-500 transition-all"
                />
              </div>
            </div>

            <label className="flex items-center gap-2 min-h-[44px] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={landlordAtPG}
                onChange={(e) => setLandlordAtPG(e.target.checked)}
                className="rounded text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
              />
              <span className="text-xs font-semibold text-slate-700">
                Landlord stays on the same PG / premises
              </span>
            </label>
          </div>

          {/* Section 4: Student Amenities & Categories */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              4. Amenities &amp; Tags
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setAcRoom(!acRoom)}
                className={`min-h-[44px] flex items-center justify-center gap-2 p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  acRoom 
                    ? 'bg-blue-50 border-blue-400 text-blue-700 shadow-xs' 
                    : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                }`}
              >
                <Wind className={`w-4 h-4 ${acRoom ? 'text-blue-600' : 'text-slate-400'}`} />
                <span>AC Room</span>
              </button>

              <button
                type="button"
                onClick={() => setWaterGeyser(!waterGeyser)}
                className={`min-h-[44px] flex items-center justify-center gap-2 p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  waterGeyser 
                    ? 'bg-amber-50 border-amber-400 text-amber-800 shadow-xs' 
                    : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                }`}
              >
                <Flame className={`w-4 h-4 ${waterGeyser ? 'text-amber-600' : 'text-slate-400'}`} />
                <span>Water Geyser</span>
              </button>

              <button
                type="button"
                onClick={() => setElectricityBackup(!electricityBackup)}
                className={`min-h-[44px] flex items-center justify-center gap-2 p-2.5 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                  electricityBackup 
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-800 shadow-xs' 
                    : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                }`}
              >
                <Zap className={`w-4 h-4 ${electricityBackup ? 'text-emerald-600' : 'text-slate-400'}`} />
                <span>Power Backup</span>
              </button>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Custom Tags / Filters (comma-separated)
              </label>
              <input
                type="text"
                value={customCategories}
                onChange={(e) => setCustomCategories(e.target.value)}
                placeholder="Single Room, Attached Washroom, Boys Only, Walking to Gate 1"
                className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 outline-none focus:bg-white focus:border-blue-500 transition-all"
              />
            </div>
          </div>

          {/* Modal Footer */}
          <div className="pt-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-600/30 transition-all cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>{isSubmitting ? 'Saving & Syncing...' : 'Save & Sync Details'}</span>
            </button>
          </div>

        </form>

      </div>
      </div>
    </ModalPortal>
  );
}
