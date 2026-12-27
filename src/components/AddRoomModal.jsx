import React, { useState, useRef, useEffect } from 'react';
import { 
  X, 
  Upload, 
  Video, 
  MapPin, 
  IndianRupee, 
  Zap, 
  Wind, 
  Flame, 
  UserCheck, 
  Plus, 
  Check, 
  LocateFixed, 
  AlertCircle,
  Loader2,
  Bed,
  UtensilsCrossed,
  Bath,
  Scissors,
  GitFork,
  CheckCircle2,
  Trash2
} from 'lucide-react';
import MapView from './MapView';
import ModalPortal from './ModalPortal';
import { useAuth } from '../context/AuthContext';
import {
  uploadMediaBatchDirectToCloudinary,
  clearAllUploadCaches,
  MAX_VIDEO_SIZE_MB,
  MAX_IMAGE_SIZE_MB
} from '../utils/cloudinaryUpload';

const normalizeText = (val) => String(val || '').trim().toLowerCase();

const normalizeComparableVideoUrl = (url) => {
  const trimmed = String(url || '').trim();
  if (!trimmed) return '';
  if (trimmed.includes('cloudinary.com') && trimmed.includes('/video/upload/') && !trimmed.includes('/ac_none')) {
    return trimmed.replace('/video/upload/', '/video/upload/ac_none,q_auto/');
  }
  return trimmed;
};

const formatEta = (seconds) => {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0) return '';
  if (seconds < 60) return `~${seconds}s left`;
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `~${mins}m ${secs}s left`;
};

export default function AddRoomModal({ isOpen, onClose, onRoomAdded, existingListings = [] }) {
  if (!isOpen) return null;

  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [rentAmount, setRentAmount] = useState('');
  const [electricityPerUnit, setElectricityPerUnit] = useState('8.0');
  const [priceGroup, setPriceGroup] = useState('auto');
  const [status, setStatus] = useState('available');
  
  // Specific checkboxes
  const [landlordAtPG, setLandlordAtPG] = useState(false);
  const [landlordName, setLandlordName] = useState('');
  const [landlordPhone, setLandlordPhone] = useState('');
  const [electricityBackup, setElectricityBackup] = useState(true);
  const [acRoom, setAcRoom] = useState(false);
  const [waterGeyser, setWaterGeyser] = useState(true);

  // GPS pin
  const [address, setAddress] = useState('');
  const [latitude, setLatitude] = useState(28.5355);
  const [longitude, setLongitude] = useState(77.2090);
  const [fetchingAddress, setFetchingAddress] = useState(false);
  const [searchingAddress, setSearchingAddress] = useState(false);

  // Custom tags
  const [tagInput, setTagInput] = useState('');
  const [tags, setTags] = useState(['Single Room', 'Attached Washroom']);

  // Tree-structured Video Media (Root: Sleeping Room, Left: Kitchen, Right: Washing Room)
  const [videoSleepingFile, setVideoSleepingFile] = useState(null);
  const [videoSleepingUrl, setVideoSleepingUrl] = useState('');

  const [videoKitchenFile, setVideoKitchenFile] = useState(null);
  const [videoKitchenUrl, setVideoKitchenUrl] = useState('');

  const [videoWashingFile, setVideoWashingFile] = useState(null);
  const [videoWashingUrl, setVideoWashingUrl] = useState('');

  // Cover photo
  const [imageFile, setImageFile] = useState(null);
  const [imageUrlFallback, setImageUrlFallback] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadStatusText, setUploadStatusText] = useState('');
  const [uploadPercent, setUploadPercent] = useState(0);
  const [uploadMetrics, setUploadMetrics] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const uploadAbortRef = useRef(null);

  useEffect(() => {
    return () => {
      if (uploadAbortRef.current) {
        uploadAbortRef.current.abort();
      }
    };
  }, []);

  const handleCancelUpload = () => {
    if (uploadAbortRef.current) {
      uploadAbortRef.current.abort();
    }
  };

  // Reverse geocoding helper (Fast cached backend proxy with client fallback)
  const fetchAddressForCoords = async (lat, lng) => {
    setFetchingAddress(true);
    try {
      // 1. Try cached backend endpoint first
      const apiRes = await fetch(`/api/geocode/reverse?lat=${lat}&lng=${lng}`);
      if (apiRes.ok) {
        const json = await apiRes.json();
        if (json.success && json.data?.formattedAddress) {
          setAddress(json.data.formattedAddress);
          return;
        }
      }

      // 2. Client fallback
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`, {
        headers: { 'Accept-Language': 'en' }
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.display_name) {
          const road = data.address?.road || data.address?.pedestrian || data.address?.footway || data.address?.neighbourhood || '';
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
  };

  // Add tag
  const handleAddTag = () => {
    if (tagInput.trim() && !tags.includes(tagInput.trim())) {
      setTags([...tags, tagInput.trim()]);
      setTagInput('');
    }
  };

  const handleRemoveTag = (tagToRemove) => {
    setTags(tags.filter(t => t !== tagToRemove));
  };

  // Geolocation with high accuracy
  const handleGetCurrentLocation = () => {
    if ('geolocation' in navigator) {
      setFetchingAddress(true);
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = parseFloat(pos.coords.latitude.toFixed(5));
          const lng = parseFloat(pos.coords.longitude.toFixed(5));
          setLatitude(lat);
          setLongitude(lng);
          fetchAddressForCoords(lat, lng);
        },
        (err) => {
          console.warn('Geolocation error:', err);
          setFetchingAddress(false);
          alert('Could not access current location. Please check browser GPS permissions or click directly on the map.');
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
      );
    } else {
      alert('Geolocation is not supported by your browser.');
    }
  };

  // Handle map click in modal (avoids duplicate reverse-geocode requests if addr is being resolved or already resolved by MapView)
  const handleLocationSelect = (lat, lng, addr) => {
    const rLat = parseFloat(lat.toFixed(5));
    const rLng = parseFloat(lng.toFixed(5));
    setLatitude(rLat);
    setLongitude(rLng);
    if (addr && typeof addr === 'string') {
      setAddress(addr);
    } else if (addr === undefined) {
      fetchAddressForCoords(rLat, rLng);
    }
  };

  // Geocode typed address and pin on map
  const handleLocateTypedAddress = async () => {
    const query = address.trim();
    if (!query) return;
    setSearchingAddress(true);
    try {
      // 1. Try cached backend endpoint
      const apiRes = await fetch(`/api/geocode/search?q=${encodeURIComponent(query)}`);
      if (apiRes.ok) {
        const json = await apiRes.json();
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          const item = json.data[0];
          setLatitude(item.lat);
          setLongitude(item.lng);
          if (item.formattedAddress) {
            setAddress(item.formattedAddress);
          }
          return;
        }
      }

      // 2. Client fallback
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`, {
        headers: { 'Accept-Language': 'en' }
      });
      const data = await res.json();
      if (data && data.length > 0) {
        const item = data[0];
        setLatitude(parseFloat(parseFloat(item.lat).toFixed(5)));
        setLongitude(parseFloat(parseFloat(item.lon).toFixed(5)));
      } else {
        alert('Could not locate address on map. Please check spelling or click directly on the map.');
      }
    } catch (err) {
      console.warn('Geocoding error:', err);
    } finally {
      setSearchingAddress(false);
    }
  };

  // Submit listing
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim() || !rentAmount) {
      setErrorMsg('Please enter both room title and monthly rent.');
      return;
    }

    // Enforce mandatory 3-part video tree validation
    const hasSleeping = Boolean(videoSleepingFile || (videoSleepingUrl && videoSleepingUrl.trim()));
    const hasKitchen = Boolean(videoKitchenFile || (videoKitchenUrl && videoKitchenUrl.trim()));
    const hasWashing = Boolean(videoWashingFile || (videoWashingUrl && videoWashingUrl.trim()));

    if (!hasSleeping || !hasKitchen || !hasWashing) {
      const missing = [];
      if (!hasSleeping) missing.push('Sleeping Room (Root Node)');
      if (!hasKitchen) missing.push('Kitchen (Left Subtree)');
      if (!hasWashing) missing.push('Washing Room (Right Subtree)');
      setErrorMsg(`All 3 video tour sections are mandatory. Missing: ${missing.join(', ')}. If you only have one video, please trim it into 3 separate clips.`);
      return;
    }

    // Stop upfront ONLY if this exact room or sleeping room video URL is already listed/uploaded
    const normalizedTitle = normalizeText(title);
    const normalizedAddress = normalizeText(address || 'Near Student University Hub');
    const numericRent = Number(rentAmount);
    const comparableSleepingUrl = !videoSleepingFile
      ? normalizeComparableVideoUrl(videoSleepingUrl)
      : '';

    const duplicateListing = Array.isArray(existingListings)
      ? existingListings.find((item) => {
          if (!item) return false;
          const sameRoom =
            normalizeText(item.title) === normalizedTitle &&
            Number(item.rentAmount) === numericRent &&
            normalizeText(item.address || 'Near Student University Hub') === normalizedAddress;
          if (sameRoom) return true;

          if (comparableSleepingUrl) {
            const existingRootUrl = normalizeComparableVideoUrl(
              item.videoTree?.root?.url || item.videoUrl
            );
            if (existingRootUrl && existingRootUrl === comparableSleepingUrl) {
              return true;
            }
          }
          return false;
        })
      : null;

    if (duplicateListing) {
      setErrorMsg(
        `This room or video is already listed under "${duplicateListing.title}". Duplicate uploads are blocked.`
      );
      return;
    }

    setIsSubmitting(true);
    setErrorMsg('');
    setUploadStatusText('Authorizing parallel upload...');
    setUploadPercent(2);
    setUploadMetrics(null);

    const abortController = new AbortController();
    uploadAbortRef.current = abortController;

    try {
      // Upload selected video/image files directly to Cloudinary IN PARALLEL with fresh chunked upload IDs
      const directUploads = {
        sleeping: null,
        kitchen: null,
        washing: null,
        image: null
      };

      const fileTasks = [
        videoSleepingFile ? { key: 'sleeping', file: videoSleepingFile, resourceType: 'video', label: 'Sleeping Room' } : null,
        videoKitchenFile ? { key: 'kitchen', file: videoKitchenFile, resourceType: 'video', label: 'Kitchen' } : null,
        videoWashingFile ? { key: 'washing', file: videoWashingFile, resourceType: 'video', label: 'Washing Room' } : null,
        imageFile ? { key: 'image', file: imageFile, resourceType: 'image', label: 'Cover Photo' } : null
      ].filter(Boolean);

      // Pre-validate all file sizes upfront (500MB per video section, 25MB pre-compression cover photo)
      for (const task of fileTasks) {
        const sizeMb = task.file.size / (1024 * 1024);
        const maxMb = task.resourceType === 'image' ? MAX_IMAGE_SIZE_MB : MAX_VIDEO_SIZE_MB;
        if (sizeMb > maxMb) {
          throw new Error(
            `${task.label} is ${sizeMb.toFixed(1)} MB, which exceeds the ${maxMb} MB per-file limit. Please trim or compress it first.`
          );
        }
      }

      let fallbackToServerMultipart = false;

      if (fileTasks.length > 0) {
        setUploadStatusText(
          fileTasks.length > 1
            ? `Uploading ${fileTasks.length} media files in parallel...`
            : `Uploading ${fileTasks[0].label}...`
        );
        try {
          const batchResults = await uploadMediaBatchDirectToCloudinary(fileTasks, {
            signal: abortController.signal,
            onProgress: ({ overallPercent, speedMbps, etaSeconds, perFile }) => {
              // Reserve 0-92% for media upload, 92-100% for Neon Postgres save
              const scaledOverall = Math.min(92, Math.max(2, Math.round(overallPercent * 0.92)));
              setUploadPercent(scaledOverall);
              setUploadMetrics({ speedMbps, etaSeconds, perFile });

              const doneCount = Object.values(perFile).filter((f) => f.status === 'done').length;
              const totalCount = fileTasks.length;
              const speedPart = speedMbps >= 0.1 ? ` • ${speedMbps.toFixed(1)} MB/s` : '';
              const etaPart = etaSeconds ? ` • ${formatEta(etaSeconds)}` : '';
              setUploadStatusText(
                `Uploading media (${doneCount}/${totalCount} done)${speedPart}${etaPart}`
              );
            }
          });

          for (const task of fileTasks) {
            if (batchResults[task.key]?.url) {
              directUploads[task.key] = batchResults[task.key];
            }
          }
        } catch (uploadErr) {
          if (uploadErr?.code === 'CLOUDINARY_NOT_CONFIGURED') {
            fallbackToServerMultipart = true;
          } else {
            throw uploadErr;
          }
        }
      }

      setUploadStatusText('Saving room listing to Neon Postgres...');
      setUploadPercent(95);

      let res;
      if (!fallbackToServerMultipart) {
        // JSON fast-path: skips multipart FormData + Multer parsing on the backend completely
        const jsonPayload = {
          title,
          description,
          rentAmount,
          electricityPerUnit,
          ...(priceGroup !== 'auto' ? { priceGroup } : {}),
          landlordAtPG,
          landlordName,
          landlordPhone,
          electricityBackup,
          acRoom,
          waterGeyser,
          latitude,
          longitude,
          address,
          customCategories: tags,
          status,
          agentId: user?.id || 'user-admin-1',
          agentName: user?.name || 'Off-Campus Housing Desk',
          videoUrl_sleeping: directUploads.sleeping?.url || videoSleepingUrl.trim() || undefined,
          videoPublicId_sleeping: directUploads.sleeping?.publicId || undefined,
          videoUrl_kitchen: directUploads.kitchen?.url || videoKitchenUrl.trim() || undefined,
          videoPublicId_kitchen: directUploads.kitchen?.publicId || undefined,
          videoUrl_washing: directUploads.washing?.url || videoWashingUrl.trim() || undefined,
          videoPublicId_washing: directUploads.washing?.publicId || undefined,
          imageUrl: directUploads.image?.url || imageUrlFallback || undefined,
          imagePublicId: directUploads.image?.publicId || undefined
        };

        res = await fetch('/api/listings', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(jsonPayload),
          signal: abortController.signal
        });
      } else {
        // Local-dev multipart fallback when Cloudinary credentials are not configured
        const formData = new FormData();
        formData.append('title', title);
        formData.append('description', description);
        formData.append('rentAmount', rentAmount);
        formData.append('electricityPerUnit', electricityPerUnit);
        if (priceGroup !== 'auto') formData.append('priceGroup', priceGroup);
        formData.append('landlordAtPG', landlordAtPG);
        formData.append('landlordName', landlordName);
        formData.append('landlordPhone', landlordPhone);
        formData.append('electricityBackup', electricityBackup);
        formData.append('acRoom', acRoom);
        formData.append('waterGeyser', waterGeyser);
        formData.append('latitude', latitude);
        formData.append('longitude', longitude);
        formData.append('address', address);
        formData.append('customCategories', tags.join(','));
        formData.append('status', status);
        formData.append('agentId', user?.id || 'user-admin-1');
        formData.append('agentName', user?.name || 'Off-Campus Housing Desk');

        if (videoSleepingFile) formData.append('video_sleeping', videoSleepingFile);
        else if (videoSleepingUrl.trim()) formData.append('videoUrl_sleeping', videoSleepingUrl.trim());

        if (videoKitchenFile) formData.append('video_kitchen', videoKitchenFile);
        else if (videoKitchenUrl.trim()) formData.append('videoUrl_kitchen', videoKitchenUrl.trim());

        if (videoWashingFile) formData.append('video_washing', videoWashingFile);
        else if (videoWashingUrl.trim()) formData.append('videoUrl_washing', videoWashingUrl.trim());

        if (imageFile) formData.append('image', imageFile);
        else if (imageUrlFallback) formData.append('imageUrl', imageUrlFallback);

        res = await fetch('/api/listings', {
          method: 'POST',
          body: formData,
          signal: abortController.signal
        });
      }

      const rawText = await res.text();
      let data = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }

      if (res.ok && data.success) {
        setUploadPercent(100);
        onRoomAdded(data.data);
        onClose();
      } else {
        await clearAllUploadCaches();
        setErrorMsg(data.message || `Failed to publish room (HTTP ${res.status}).`);
      }
    } catch (err) {
      await clearAllUploadCaches();
      if (err?.name === 'AbortError' || err?.code === 'ABORTED') {
        setErrorMsg('Upload cancelled and upload cache cleared. You can retry cleanly anytime.');
      } else {
        console.error('AddRoomModal upload error:', err);
        setErrorMsg(err?.message || 'Error connecting to server. Please try again.');
      }
    } finally {
      uploadAbortRef.current = null;
      setIsSubmitting(false);
      setUploadStatusText('');
      setUploadPercent(0);
      setUploadMetrics(null);
    }
  };

  return (
    <ModalPortal isOpen={isOpen} tier="base" onClose={onClose} closeOnEscape={!isSubmitting}>
      <div
        style={{ colorScheme: 'light' }}
        onClick={(e) => {
          e.stopPropagation();
          if (e.target === e.currentTarget && !isSubmitting) onClose();
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Add New Student Room Tour"
        className="fixed inset-0 h-[100dvh] min-h-[100dvh] overflow-y-auto bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-2 sm:p-6 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(0.5rem+env(safe-area-inset-bottom))]"
      >
        <div className="bg-white text-slate-900 rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-3xl overflow-hidden border border-slate-200 my-auto">
        
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-100 bg-slate-50/50">
          <div className="min-w-0">
            <h2 className="text-base sm:text-xl font-bold text-slate-900 truncate">Add New Student Room Tour</h2>
            <p className="text-xs text-slate-500">Upload video tour, set GPS pin, rent & student amenities</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body / Form */}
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
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-xs font-semibold text-red-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Section 1: Basic Details */}
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Room / PG Title *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Sunrise Single Occupancy PG near Metro"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                  <IndianRupee className="w-3.5 h-3.5 text-blue-600" /> Monthly Rent (₹) *
                </label>
                <input
                  type="number"
                  required
                  placeholder="e.g. 4500"
                  value={rentAmount}
                  onChange={(e) => setRentAmount(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" /> Electricity Rate (₹ / unit)
                </label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="e.g. 8.0"
                  value={electricityPerUnit}
                  onChange={(e) => setElectricityPerUnit(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-900 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Pricing Tier Group
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { id: 'standard', label: 'Standard (≤ ₹8k)' },
                    { id: 'premium', label: 'Comfort / AC (> ₹8k)' }
                  ].map((tier) => (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => setPriceGroup(tier.id)}
                      className={`min-h-[44px] py-2 px-2 rounded-xl text-xs font-medium border text-center transition-all cursor-pointer ${
                        priceGroup === tier.id 
                          ? 'bg-blue-50 border-blue-500 text-blue-700 font-bold ring-2 ring-blue-500/20' 
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {tier.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  Initial Room Status
                </label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:bg-white focus:ring-2 focus:ring-blue-500/20 outline-none cursor-pointer"
                >
                  <option value="available">🟢 Available for Rent</option>
                  <option value="occupied">🔴 Booked / Occupied</option>
                  <option value="reserved">🟡 Reserved / Token Paid</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                Description
              </label>
              <textarea
                rows={2}
                placeholder="Details about ventilation, study table, room rules, nearby landmarks..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                className="w-full px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 outline-none"
              />
            </div>
          </div>

          {/* Section 2: Required Student Amenities Checkboxes */}
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">
              Key Student Amenities (Check all that apply)
            </h3>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {/* Landlord stays at PG */}
              <label className="flex items-center gap-3 p-3 min-h-[44px] rounded-xl bg-white border border-slate-200 hover:border-slate-300 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={landlordAtPG}
                  onChange={(e) => setLandlordAtPG(e.target.checked)}
                  className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                />
                <div className="text-xs">
                  <span className="font-semibold text-slate-800 flex items-center gap-1">
                    <UserCheck className="w-3.5 h-3.5 text-slate-600" /> Landlord stays at PG
                  </span>
                  <p className="text-[11px] text-slate-500">Uncheck if students have independent entry</p>
                </div>
              </label>

              {/* Electricity Backup */}
              <label className="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-slate-200 hover:border-slate-300 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={electricityBackup}
                  onChange={(e) => setElectricityBackup(e.target.checked)}
                  className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                />
                <div className="text-xs">
                  <span className="font-semibold text-slate-800 flex items-center gap-1">
                    <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500" /> Electricity Backup available
                  </span>
                  <p className="text-[11px] text-slate-500">Inverter or generator for power cuts</p>
                </div>
              </label>

              {/* AC Room */}
              <label className="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-slate-200 hover:border-slate-300 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={acRoom}
                  onChange={(e) => setAcRoom(e.target.checked)}
                  className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                />
                <div className="text-xs">
                  <span className="font-semibold text-slate-800 flex items-center gap-1">
                    <Wind className="w-3.5 h-3.5 text-sky-600" /> AC Room
                  </span>
                  <p className="text-[11px] text-slate-500">Equipped with air conditioner</p>
                </div>
              </label>

              {/* Water Geyser */}
              <label className="flex items-center gap-3 p-2.5 rounded-xl bg-white border border-slate-200 hover:border-slate-300 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  checked={waterGeyser}
                  onChange={(e) => setWaterGeyser(e.target.checked)}
                  className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                />
                <div className="text-xs">
                  <span className="font-semibold text-slate-800 flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-rose-600" /> Water Geyser
                  </span>
                  <p className="text-[11px] text-slate-500">Hot water geyser in bathroom</p>
                </div>
              </label>
            </div>
          </div>

          {/* Section 2B: Landlord Contact (Private - Admin Only) */}
          <div className="p-4 bg-amber-50/60 rounded-2xl border border-amber-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-amber-950 uppercase tracking-wider flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-amber-600" /> Landlord / Property Owner (Private)
                </h3>
                <p className="text-[11px] text-amber-700">
                  🔒 Strictly confidential for Main Admin. Students will never see these contact details.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Landlord Full Name
                </label>
                <input
                  type="text"
                  placeholder="e.g. Ramesh Gupta"
                  value={landlordName}
                  onChange={(e) => setLandlordName(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-amber-500/20 outline-none"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Landlord Phone Number *
                </label>
                <input
                  type="tel"
                  placeholder="e.g. +91 98101 23456"
                  value={landlordPhone}
                  onChange={(e) => setLandlordPhone(e.target.value)}
                  className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-amber-500/20 outline-none"
                />
              </div>
            </div>
          </div>

          {/* Section 3: Custom Categories & Tags */}
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
              Custom Categories / Tags
            </label>
            <div className="flex flex-col sm:flex-row gap-2 mb-2">
              <input
                type="text"
                placeholder="e.g. Boys Only, Walking distance to Metro, Attached Balcony"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleAddTag(); } }}
                className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:ring-2 focus:ring-blue-500/20 outline-none"
              />
              <button
                type="button"
                onClick={handleAddTag}
                className="min-h-[44px] px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-xl text-xs font-semibold cursor-pointer shrink-0"
              >
                Add Tag
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((tag) => (
                <span
                  key={tag}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200"
                >
                  {tag}
                  <button
                    type="button"
                    onClick={() => handleRemoveTag(tag)}
                    className="hover:text-red-500 cursor-pointer ml-1"
                  >
                    ×
                  </button>
                </span>
              ))}
            </div>
          </div>

          {/* Section 4: Tree Structure Video Tour Upload (Max 3, All Mandatory) */}
          <div className="p-3.5 sm:p-5 bg-slate-50 rounded-2xl sm:rounded-3xl border border-slate-200/90 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 pb-1 border-b border-slate-200/60">
              <div className="min-w-0">
                <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <GitFork className="w-4 h-4 text-blue-600 rotate-180 shrink-0" />
                  <span>3-Part Room Tour Tree Structure</span>
                </h3>
                <p className="text-[11px] text-slate-500">
                  Binary tree video tour: Sleeping Room (Root), Kitchen (Left), Washing Room (Right).
                </p>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-100/80 px-2.5 py-1 rounded-full w-fit shrink-0">
                Max {MAX_VIDEO_SIZE_MB}MB / Video
              </span>
            </div>

            {/* Single Continuous Video Guidance Banner */}
            <div className="p-3 sm:p-3.5 bg-amber-50/90 border border-amber-200/90 rounded-2xl flex items-start gap-2.5 sm:gap-3 text-xs text-amber-950">
              <div className="p-2 rounded-xl bg-amber-500 text-white shrink-0 mt-0.5 shadow-sm">
                <Scissors className="w-4 h-4" />
              </div>
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-extrabold text-amber-950">Have only one continuous video?</span>
                  <span className="text-[10px] bg-amber-200 text-amber-900 px-2 py-0.5 rounded-full font-black uppercase tracking-wider">Tip</span>
                </div>
                <p className="text-[11px] text-amber-800 leading-relaxed">
                  Use your phone's built-in video editor or trimmer to split your single walkthrough into <strong>3 separate clips</strong>:
                  <strong className="text-amber-950"> 1) Sleeping Room</strong>, 
                  <strong className="text-amber-950"> 2) Kitchen</strong>, and 
                  <strong className="text-amber-950"> 3) Washing Room</strong>. 
                  Audio tracks are automatically removed upon upload to reduce file sizes and stream on mute for a silent walkthrough experience.
                </p>
              </div>
            </div>

            {/* Tree Completion Status Tracker (Wraps cleanly on narrow mobile screens) */}
            <div className="p-2.5 sm:p-3 bg-white rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-700 flex items-center gap-1.5 shrink-0">
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
                Tour Tree Readiness:
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  (videoSleepingFile || videoSleepingUrl.trim()) ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-400'
                }`}>
                  🛏️ Root: {(videoSleepingFile || videoSleepingUrl.trim()) ? 'Ready' : 'Pending'}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  (videoKitchenFile || videoKitchenUrl.trim()) ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-400'
                }`}>
                  🍳 Left: {(videoKitchenFile || videoKitchenUrl.trim()) ? 'Ready' : 'Pending'}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  (videoWashingFile || videoWashingUrl.trim()) ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-400'
                }`}>
                  🚿 Right: {(videoWashingFile || videoWashingUrl.trim()) ? 'Ready' : 'Pending'}
                </span>
              </div>
            </div>

            {/* Visual Binary Tree Container */}
            <div className="space-y-3">
              
              {/* 1. ROOT NODE: Sleeping Room */}
              <div className="p-3.5 sm:p-4 bg-blue-50/70 rounded-2xl border-2 border-blue-200 space-y-2.5 overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="p-1.5 rounded-lg bg-blue-600 text-white shrink-0">
                      <Bed className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-xs font-black text-blue-950 uppercase tracking-wider block">
                        Root Node: Sleeping Room
                      </span>
                      <span className="text-[10px] text-blue-800">
                        Main bedroom / living area (Required)
                      </span>
                    </div>
                  </div>
                  <span className="text-[10px] font-extrabold text-red-600 bg-red-100 px-2 py-0.5 rounded-md shrink-0">
                    Required
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  <div className="min-w-0">
                    <input
                      type="file"
                      accept="video/*"
                      onChange={(e) => setVideoSleepingFile(e.target.files[0] || null)}
                      className="block w-full max-w-full min-h-[44px] text-xs text-slate-500 file:mr-2 file:min-h-[44px] file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700 file:cursor-pointer"
                    />
                    {videoSleepingFile && (
                      <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-emerald-700 font-medium min-w-0">
                        <span className="truncate min-w-0">✓ {videoSleepingFile.name} ({(videoSleepingFile.size / (1024 * 1024)).toFixed(1)} MB)</span>
                        <button
                          type="button"
                          onClick={() => setVideoSleepingFile(null)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                          title="Remove file"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <input
                      type="url"
                      placeholder="Or paste sleeping room video URL"
                      value={videoSleepingUrl}
                      onChange={(e) => setVideoSleepingUrl(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 bg-white border border-blue-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-500/20 outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Tree Branch Visual Connector (horizontal on md+, vertical stem on mobile) */}
              <div className="hidden md:flex flex-col items-center justify-center my-1">
                <div className="w-0.5 h-4 bg-slate-300" />
                <div className="w-2/3 h-0.5 bg-slate-300" />
                <div className="flex justify-between w-2/3">
                  <div className="w-0.5 h-3 bg-slate-300" />
                  <div className="w-0.5 h-3 bg-slate-300" />
                </div>
              </div>
              <div className="flex md:hidden justify-center my-0.5">
                <div className="w-0.5 h-4 bg-slate-300" />
              </div>

              {/* Subtree Nodes Grid (Stacked vertically <768px, side-by-side on md+) */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* 2. LEFT SUBTREE: Kitchen */}
                <div className="p-3.5 sm:p-4 bg-amber-50/70 rounded-2xl border-2 border-amber-200 space-y-2.5 overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="p-1.5 rounded-lg bg-amber-600 text-white shrink-0">
                        <UtensilsCrossed className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-black text-amber-950 uppercase tracking-wider block">
                          Left Subtree: Kitchen
                        </span>
                        <span className="text-[10px] text-amber-800">
                          Cooking area / kitchenette (Required)
                        </span>
                      </div>
                    </div>
                    <span className="text-[10px] font-extrabold text-red-600 bg-red-100 px-2 py-0.5 rounded-md shrink-0">
                      Required
                    </span>
                  </div>

                  <div className="flex flex-col gap-2.5 pt-1">
                    <input
                      type="file"
                      accept="video/*"
                      onChange={(e) => setVideoKitchenFile(e.target.files[0] || null)}
                      className="block w-full max-w-full min-h-[44px] text-xs text-slate-500 file:mr-2 file:min-h-[44px] file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-amber-600 file:text-white hover:file:bg-amber-700 file:cursor-pointer"
                    />
                    {videoKitchenFile && (
                      <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-700 font-medium min-w-0">
                        <span className="truncate min-w-0">✓ {videoKitchenFile.name} ({(videoKitchenFile.size / (1024 * 1024)).toFixed(1)} MB)</span>
                        <button
                          type="button"
                          onClick={() => setVideoKitchenFile(null)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                          title="Remove file"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                    <input
                      type="url"
                      placeholder="Or paste kitchen video URL"
                      value={videoKitchenUrl}
                      onChange={(e) => setVideoKitchenUrl(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 bg-white border border-amber-200 rounded-xl text-xs focus:ring-2 focus:ring-amber-500/20 outline-none"
                    />
                  </div>
                </div>

                {/* 3. RIGHT SUBTREE: Washing Room */}
                <div className="p-3.5 sm:p-4 bg-teal-50/70 rounded-2xl border-2 border-teal-200 space-y-2.5 overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="p-1.5 rounded-lg bg-teal-600 text-white shrink-0">
                        <Bath className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs font-black text-teal-950 uppercase tracking-wider block">
                          Right Subtree: Washing Room
                        </span>
                        <span className="text-[10px] text-teal-800">
                          Washroom / bathroom (Required)
                        </span>
                      </div>
                    </div>
                    <span className="text-[10px] font-extrabold text-red-600 bg-red-100 px-2 py-0.5 rounded-md shrink-0">
                      Required
                    </span>
                  </div>

                  <div className="flex flex-col gap-2.5 pt-1">
                    <input
                      type="file"
                      accept="video/*"
                      onChange={(e) => setVideoWashingFile(e.target.files[0] || null)}
                      className="block w-full max-w-full min-h-[44px] text-xs text-slate-500 file:mr-2 file:min-h-[44px] file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-teal-600 file:text-white hover:file:bg-teal-700 file:cursor-pointer"
                    />
                    {videoWashingFile && (
                      <div className="flex items-center justify-between gap-2 text-[11px] text-emerald-700 font-medium min-w-0">
                        <span className="truncate min-w-0">✓ {videoWashingFile.name} ({(videoWashingFile.size / (1024 * 1024)).toFixed(1)} MB)</span>
                        <button
                          type="button"
                          onClick={() => setVideoWashingFile(null)}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-red-600 cursor-pointer shrink-0"
                          title="Remove file"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                    <input
                      type="url"
                      placeholder="Or paste washing room video URL"
                      value={videoWashingUrl}
                      onChange={(e) => setVideoWashingUrl(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 bg-white border border-teal-200 rounded-xl text-xs focus:ring-2 focus:ring-teal-500/20 outline-none"
                    />
                  </div>
                </div>

              </div>

            </div>

            {/* Cover Photo Upload (Card Thumbnail) */}
            <div className="p-3.5 sm:p-4 bg-white rounded-2xl border border-slate-200 space-y-2.5 pt-3 overflow-hidden">
              <label className="block text-xs font-bold text-slate-800">
                Cover Photo (Card Thumbnail)
              </label>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="min-w-0">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setImageFile(e.target.files[0] || null)}
                    className="block w-full max-w-full min-h-[44px] text-xs text-slate-500 file:mr-3 file:min-h-[44px] file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-slate-800 file:text-white hover:file:bg-slate-900 file:cursor-pointer"
                  />
                  {imageFile && (
                    <p className="mt-1 text-[11px] text-emerald-600 font-medium truncate">
                      ✓ Photo selected: {imageFile.name}
                    </p>
                  )}
                </div>

                <div className="min-w-0">
                  <input
                    type="url"
                    placeholder="Or paste cover photo URL"
                    value={imageUrlFallback}
                    onChange={(e) => setImageUrlFallback(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-500/20 outline-none"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Section 5: GPS Location Pin on Map */}
          <div className="p-3.5 sm:p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-blue-600 shrink-0" /> House GPS Pin Location
                </h3>
                <p className="text-[11px] text-slate-500">Click anywhere on the map below to place the pin</p>
              </div>
              <button
                type="button"
                onClick={handleGetCurrentLocation}
                className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold cursor-pointer transition-colors shrink-0"
              >
                <LocateFixed className="w-4 h-4" />
                <span>My Location</span>
              </button>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-1 mb-1">
                <label className="block text-xs font-semibold text-slate-600">
                  House Address / Landmark
                </label>
                <div className="flex items-center gap-2">
                  {fetchingAddress && (
                    <span className="flex items-center gap-1 text-[10px] text-blue-600 font-medium animate-pulse">
                      <Loader2 className="w-3 h-3 animate-spin" /> Fetching street name...
                    </span>
                  )}
                  {searchingAddress && (
                    <span className="flex items-center gap-1 text-[10px] text-blue-600 font-medium animate-pulse">
                      <Loader2 className="w-3 h-3 animate-spin" /> Locating on map...
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  placeholder="e.g. House #14, Lane 2, Near Engineering Campus Gate"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      e.stopPropagation();
                      handleLocateTypedAddress();
                    }
                  }}
                  className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 bg-white border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-blue-500/20 outline-none"
                />
                <button
                  type="button"
                  onClick={handleLocateTypedAddress}
                  disabled={searchingAddress || !address.trim()}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
                  title="Locate this address on the map below"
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
            <div className="h-64 sm:h-72 w-full rounded-2xl overflow-hidden border border-slate-200 shadow-inner">
              <MapView
                pickerMode={true}
                pickerLocation={{ lat: latitude, lng: longitude }}
                onLocationSelect={handleLocationSelect}
              />
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-mono text-slate-600 bg-white p-2.5 rounded-xl border border-slate-200">
              <span>Latitude: <strong>{latitude}</strong></span>
              <span>Longitude: <strong>{longitude}</strong></span>
            </div>
          </div>

          {/* Live Parallel Direct-to-Cloudinary Upload Progress */}
          {isSubmitting && (
            <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-xs font-bold text-blue-900">
                <span className="flex items-center gap-2 min-w-0">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-600 shrink-0" />
                  <span className="truncate">{uploadStatusText || 'Uploading media & saving listing...'}</span>
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono">{uploadPercent}%</span>
                  {uploadPercent < 93 && (
                    <button
                      type="button"
                      onClick={handleCancelUpload}
                      className="text-[11px] font-semibold text-red-600 hover:text-red-700 underline cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </div>
              <div className="w-full h-2 bg-blue-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-600 rounded-full transition-all duration-200"
                  style={{ width: `${Math.max(4, uploadPercent)}%` }}
                />
              </div>
              {uploadMetrics?.perFile && (
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  {Object.entries(uploadMetrics.perFile).map(([key, info]) => (
                    <span
                      key={key}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        info.status === 'done'
                          ? 'bg-emerald-100 text-emerald-800'
                          : info.status === 'uploading'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      <span>{info.label}:</span>
                      <span className="font-mono">{info.status === 'done' ? '✓' : `${info.percent}%`}</span>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Modal Footer */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3 pt-4 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="min-h-[44px] px-5 py-2.5 rounded-xl text-slate-600 hover:bg-slate-100 disabled:opacity-40 font-semibold text-xs transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 text-white font-bold text-xs shadow-md shadow-blue-600/30 transition-all cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? (uploadStatusText || 'Uploading & Saving...') : 'Publish Room Listing'}
            </button>
          </div>

        </form>
      </div>
      </div>
    </ModalPortal>
  );
}
