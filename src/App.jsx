import React, { useState, useEffect, useMemo, useCallback, useDeferredValue, lazy, Suspense } from 'react';
import Navbar from './components/Navbar';
import HomePage from './components/HomePage';
import AboutPage from './components/AboutPage';
import FilterBar from './components/FilterBar';
import RoomCard from './components/RoomCard';
import FloatingAgentWidget from './components/FloatingAgentWidget';
import InstallAppBanner from './components/InstallAppBanner';
import ModalPortal from './components/ModalPortal';
import PriceTierCarousel from './components/PriceTierCarousel';
import { PRICE_TIERS } from './constants/priceTiers';
import { useAuth } from './context/AuthContext';
import { invalidateListingsCache } from './utils/cacheInvalidation';
import { getRecentRooms, recordRecentRoom, removeRecentRoom, updateRecentRoom } from './utils/recentRooms';
import { 
  AlertCircle, 
  RefreshCw, 
  Filter, 
  ShieldAlert, 
  MessageCircle,
  ArrowUpDown,
  ArrowUpNarrowWide,
  ArrowDownWideNarrow,
  Trash2,
  CheckCircle2,
  X
} from 'lucide-react';

// Code-split heavy modals & interactive map so initial page load & scrolling stay instant
const MapView = lazy(() => import('./components/MapView'));
const AddRoomModal = lazy(() => import('./components/AddRoomModal'));
const VideoPlayerModal = lazy(() => import('./components/VideoPlayerModal'));
const AuthModal = lazy(() => import('./components/AuthModal'));
const BecomeAgentModal = lazy(() => import('./components/BecomeAgentModal'));
const AdminPanelModal = lazy(() => import('./components/AdminPanelModal'));
const AgentDashboardModal = lazy(() => import('./components/AgentDashboardModal'));
const DeleteRequestModal = lazy(() => import('./components/DeleteRequestModal'));
const EditRoomModal = lazy(() => import('./components/EditRoomModal'));
const ContactSupportModal = lazy(() => import('./components/ContactSupportModal'));

export default function App() {
  const {
    user,
    isAdmin,
    isAgent,
    isAuthenticated,
    isAuthModalOpen,
    openAuthModal,
    closeAuthModal,
    isAdminPanelOpen,
    openAdminPanel,
    closeAdminPanel,
    isAgentDashboardOpen,
    openAgentDashboard,
    closeAgentDashboard,
    sessionResetNonce,
    revocationNotice,
    clearRevocationNotice
  } = useAuth();

  const [listings, setListings] = useState([]);
  const [recentRooms, setRecentRooms] = useState(() => getRecentRooms());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Lightweight History API routing: "/" renders HomePage, "/rooms" or "/explore" renders the Room Tours Explorer
  const [currentPath, setCurrentPath] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [pendingRoomIdFromUrl, setPendingRoomIdFromUrl] = useState(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('room') || null;
  });

  const normalizedPath = (currentPath || '/').replace(/\/+$/, '') || '/';
  const isRoomsPage =
    normalizedPath === '/rooms' ||
    normalizedPath.startsWith('/rooms/') ||
    normalizedPath === '/explore' ||
    normalizedPath.startsWith('/explore/');
  const isAboutPage =
    normalizedPath === '/about' ||
    normalizedPath.startsWith('/about/');
  const isHomePage = normalizedPath === '/';
  const isPublicEditorialPage = isHomePage || isAboutPage;

  // Filters state (hydrated from URL query parameters when arriving on /rooms?q=...&price=... etc.)
  const [selectedBudget, setSelectedBudget] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'available' | 'occupied'
  const [searchQuery, setSearchQuery] = useState(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('q') || '';
  });
  const [priceSearch, setPriceSearch] = useState(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('price') || '';
  });
  const [sortBy, setSortBy] = useState('price-asc'); // 'price-asc' (Price: Low to High) | 'price-desc' | 'default'

  // Function for arranging rooms in ascending order of prices
  const sortRoomsByPriceAsc = (roomsList) => {
    return [...roomsList].sort((a, b) => {
      const rentA = Number(a.rentAmount) || 0;
      const rentB = Number(b.rentAmount) || 0;
      return rentA - rentB;
    });
  };

  // Function for arranging rooms in descending order of prices
  const sortRoomsByPriceDesc = (roomsList) => {
    return [...roomsList].sort((a, b) => {
      const rentA = Number(a.rentAmount) || 0;
      const rentB = Number(b.rentAmount) || 0;
      return rentB - rentA;
    });
  };

  const [filters, setFilters] = useState(() => {
    if (typeof window === 'undefined') {
      return { noLandlordOnly: false, electricityBackup: false, acRoom: false, waterGeyser: false };
    }
    const sp = new URLSearchParams(window.location.search);
    return {
      noLandlordOnly: sp.get('noLandlord') === '1',
      electricityBackup: sp.get('backup') === '1',
      acRoom: sp.get('ac') === '1',
      waterGeyser: sp.get('geyser') === '1'
    };
  });

  // Sync URL query parameters and route on browser Back/Forward (popstate)
  const applyParamsFromSearch = useCallback((searchStr) => {
    const sp = new URLSearchParams(searchStr || '');
    setSelectedBudget('all');
    setSearchQuery(sp.get('q') || '');
    setPriceSearch(sp.get('price') || '');
    setFilters({
      noLandlordOnly: sp.get('noLandlord') === '1',
      electricityBackup: sp.get('backup') === '1',
      acRoom: sp.get('ac') === '1',
      waterGeyser: sp.get('geyser') === '1'
    });
    const roomParam = sp.get('room');
    setPendingRoomIdFromUrl(roomParam || null);
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
      applyParamsFromSearch(window.location.search);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [applyParamsFromSearch]);

  const navigateToHome = useCallback(() => {
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.pushState({}, '', '/');
    }
    setCurrentPath('/');
    setPendingRoomIdFromUrl(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToAbout = useCallback(() => {
    if (typeof window !== 'undefined' && window.location.pathname !== '/about') {
      window.history.pushState({}, '', '/about');
    }
    setCurrentPath('/about');
    setPendingRoomIdFromUrl(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const navigateToRooms = useCallback((options = {}) => {
    const {
      q = '',
      price = '',
      noLandlord = false,
      backup = false,
      ac = false,
      geyser = false,
      roomId = null
    } = options || {};

    const sp = new URLSearchParams();
    if (q && q.trim()) sp.set('q', q.trim());
    if (price && String(price).trim()) sp.set('price', String(price).trim());
    if (noLandlord) sp.set('noLandlord', '1');
    if (backup) sp.set('backup', '1');
    if (ac) sp.set('ac', '1');
    if (geyser) sp.set('geyser', '1');
    if (roomId) sp.set('room', roomId);

    const qs = sp.toString();
    const targetUrl = qs ? `/rooms?${qs}` : '/rooms';

    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', targetUrl);
    }

    setSelectedBudget('all');
    setStatusFilter('all');
    setSearchQuery(q ? q.trim() : '');
    setPriceSearch(price ? String(price).trim() : '');
    setFilters({
      noLandlordOnly: Boolean(noLandlord),
      electricityBackup: Boolean(backup),
      acRoom: Boolean(ac),
      waterGeyser: Boolean(geyser)
    });
    setPendingRoomIdFromUrl(roomId || null);
    setCurrentPath('/rooms');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // UI / View State
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'split' | 'map'
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [activeVideoRoom, setActiveVideoRoom] = useState(null);

  // Local non-auth modals state (AuthModal & AdminPanelModal live in centralized AuthSessionContext)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isBecomeAgentOpen, setIsBecomeAgentOpen] = useState(false);
  const [contactSupportState, setContactSupportState] = useState({ open: false, topic: 'dispute' });
  const [roomToDeleteRequest, setRoomToDeleteRequest] = useState(null);
  const [roomPendingDelete, setRoomPendingDelete] = useState(null);
  const [isDeletingListing, setIsDeletingListing] = useState(false);
  const [roomToEdit, setRoomToEdit] = useState(null);
  const [repinningRoom, setRepinningRoom] = useState(null);
  const [toast, setToast] = useState(null); // { type: 'success' | 'error', title: string, message: string }

  const showToast = useCallback((nextToast) => {
    setToast({ id: Date.now(), ...nextToast });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.type === 'error' ? 7000 : 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  // Check if current authenticated user can edit / re-pin a given room listing
  const canManageRoom = useCallback(
    (room) => Boolean(room && (isAdmin || (isAgent && user?.id && room.agentId === user.id))),
    [isAdmin, isAgent, user?.id]
  );

  // Handle room update from Edit modal or direct Map GPS Re-pin (syncs all UI state + invalidates caches)
  const handleRoomUpdated = useCallback(async (updatedRoom, customToastMessage) => {
    if (!updatedRoom || !updatedRoom.id) return;
    setListings(prev => prev.map(l => (l.id === updatedRoom.id ? updatedRoom : l)));
    setSelectedRoom(prev => (prev?.id === updatedRoom.id ? updatedRoom : prev));
    setActiveVideoRoom(prev => (prev?.id === updatedRoom.id ? updatedRoom : prev));
    setRepinningRoom(prev => (prev?.id === updatedRoom.id ? null : prev));
    setRecentRooms(updateRecentRoom(updatedRoom));
    await invalidateListingsCache();
    showToast({
      type: 'success',
      title: 'Changes Saved & Synced',
      message:
        customToastMessage ||
        `"${updatedRoom.title}" details & GPS coordinates (${Number(updatedRoom.latitude).toFixed(5)}, ${Number(updatedRoom.longitude).toFixed(5)}) synced to Neon Postgres.`
    });
  }, [showToast]);

  // Save & Sync directly re-pinned GPS coordinates from MapView to Neon Postgres
  const handleSaveRoomPin = useCallback(async (room, { latitude, longitude, address }) => {
    if (!room || !room.id) {
      return { success: false, message: 'No room selected to pin.' };
    }
    try {
      const res = await fetch(`/api/listings/${room.id}`, {
        method: 'PUT',
        cache: 'no-store',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          latitude: Number(latitude),
          longitude: Number(longitude),
          address: typeof address === 'string' ? address.trim() : room.address
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success && data.data) {
        await handleRoomUpdated(
          data.data,
          `GPS pin for "${data.data.title}" updated to ${Number(data.data.latitude).toFixed(5)}, ${Number(data.data.longitude).toFixed(5)} and synced to database.`
        );
        return { success: true, data: data.data };
      }
      const errMsg = data.message || `Failed to save pinned location (HTTP ${res.status}).`;
      showToast({
        type: 'error',
        title: 'Pin Sync Failed',
        message: errMsg
      });
      return { success: false, message: errMsg };
    } catch (err) {
      console.error('Error syncing re-pinned room location:', err);
      const errMsg = 'Could not reach server to save pinned GPS location.';
      showToast({
        type: 'error',
        title: 'Pin Sync Failed',
        message: errMsg
      });
      return { success: false, message: errMsg };
    }
  }, [handleRoomUpdated, showToast]);

  // Pending agent applications & deletion requests count for Admin badge
  const [pendingAppsCount, setPendingAppsCount] = useState(0);

  // Fetch listings from API
  const fetchListings = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/listings', { cache: 'no-store' });
      const data = await res.json();
      if (data.success) {
        const freshListings = data.data || [];
        setListings(freshListings);
        setSelectedRoom(prev => {
          if (!prev) return null;
          return freshListings.find(item => item.id === prev.id) || prev;
        });
      } else {
        setError(data.message || 'Failed to fetch rooms');
      }
    } catch (err) {
      console.error(err);
      setError('Could not connect to backend server. Make sure server is running.');
    } finally {
      setLoading(false);
    }
  };

  // Fetch pending applications, deletion requests, agent credential alerts, and open support/dispute tickets count if Admin
  const fetchPendingCount = async () => {
    try {
      const [appsRes, delRes, alertsRes, supportRes] = await Promise.all([
        fetch('/api/agent-applications'),
        fetch('/api/delete-requests'),
        fetch('/api/admin/credential-alerts'),
        fetch('/api/admin/support-tickets')
      ]);
      const [appsData, delData, alertsData, supportData] = await Promise.all([
        appsRes.json(),
        delRes.json(),
        alertsRes.ok ? alertsRes.json() : Promise.resolve({ success: false, data: [] }),
        supportRes.ok ? supportRes.json() : Promise.resolve({ success: false, data: [] })
      ]);
      let total = 0;
      if (appsData.success && Array.isArray(appsData.data)) {
        total += appsData.data.filter(a => a.status === 'pending').length;
      }
      if (delData.success && Array.isArray(delData.data)) {
        total += delData.data.filter(r => r.status === 'pending').length;
      }
      if (alertsData.success && Array.isArray(alertsData.data)) {
        total += alertsData.data.filter(al => al.status === 'pending').length;
      }
      if (supportData.success && Array.isArray(supportData.data)) {
        total += supportData.data.filter(t => t.status === 'open' || t.status === 'in_progress').length;
      }
      setPendingAppsCount(total);
    } catch {
      // ignore
    }
  };

  // Role-based visibility helpers:
  // - Authenticated Agents & Admins see ALL rooms (available + booked)
  // - Public / Guest visitors ONLY see rooms where status === 'available' and !room.isBooked
  const canViewAllRooms = isAdmin || isAgent;
  const isRoomAvailable = (room) => {
    if (!room) return false;
    if (room.isBooked === true) return false;
    return String(room.status || 'available').toLowerCase() === 'available';
  };

  // Re-fetch listings whenever authentication role/session changes so backend applies role-based visibility
  useEffect(() => {
    fetchListings();
  }, [user?.id, user?.role]);

  // Force-close & reset ALL privileged modals, map views, and filters whenever session expires, logs out, or loses privileges
  useEffect(() => {
    if (!canViewAllRooms) {
      setIsAddModalOpen(false);
      setRoomToEdit(null);
      setRepinningRoom(null);
      setRoomToDeleteRequest(null);
      setRoomPendingDelete(null);
      setViewMode('grid');
      setStatusFilter('all');
      setPendingAppsCount(0);
      setActiveVideoRoom(prev => (prev && !isRoomAvailable(prev) ? null : prev));
      setSelectedRoom(prev => (prev && !isRoomAvailable(prev) ? null : prev));
    }
  }, [canViewAllRooms, sessionResetNonce]);

  useEffect(() => {
    if (isAdmin) {
      fetchPendingCount();
    } else {
      setPendingAppsCount(0);
    }
  }, [isAdmin, isAdminPanelOpen]);

  // Client-side defense-in-depth visibility filter
  const roleVisibleListings = useMemo(() => {
    if (canViewAllRooms) return listings;
    return listings.filter(isRoomAvailable);
  }, [listings, canViewAllRooms]);

  // If user clicked a specific featured/recent room card on HomePage (/rooms?room=<id>), open its 3-part video tour automatically
  useEffect(() => {
    if (!isRoomsPage || !pendingRoomIdFromUrl || roleVisibleListings.length === 0) return;
    const matched = roleVisibleListings.find((r) => r.id === pendingRoomIdFromUrl);
    if (matched) {
      setSelectedRoom(matched);
      setActiveVideoRoom(matched);
      setRecentRooms(recordRecentRoom(matched));
      setPendingRoomIdFromUrl(null);
    }
  }, [isRoomsPage, pendingRoomIdFromUrl, roleVisibleListings]);

  // Compute minimum and maximum listing rent
  const { minListingRent, maxListingRent } = useMemo(() => {
    if (!roleVisibleListings || roleVisibleListings.length === 0) {
      return { minListingRent: 0, maxListingRent: 0 };
    }
    const validRents = roleVisibleListings
      .map(l => Number(l.rentAmount))
      .filter(r => !isNaN(r) && r > 0);
    if (validRents.length === 0) {
      return { minListingRent: 0, maxListingRent: 0 };
    }
    return {
      minListingRent: Math.min(...validRents),
      maxListingRent: Math.max(...validRents)
    };
  }, [roleVisibleListings]);

  // Deferred filter inputs for 0ms keystroke responsiveness even with large listing sets
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const deferredPriceSearch = useDeferredValue(priceSearch);

  // Parse price search input (supports exact numbers, "k" suffix, ranges like 5000-8000)
  const parsedPriceRange = useMemo(() => {
    const raw = (deferredPriceSearch || '').trim();
    if (!raw) return null;

    let clean = raw.toLowerCase().replace(/₹/g, '').replace(/,/g, '').trim();
    clean = clean.replace(/(\d+(?:\.\d+)?)k\b/g, (match, p1) => String(parseFloat(p1) * 1000));

    // Range: "5000-8000" or "5000 to 8000"
    const rangeMatch = clean.match(/^(\d+(?:\.\d+)?)\s*(?:-|to|\.\.)\s*(\d+(?:\.\d+)?)$/);
    if (rangeMatch) {
      const v1 = parseFloat(rangeMatch[1]);
      const v2 = parseFloat(rangeMatch[2]);
      return {
        type: 'range',
        min: Math.min(v1, v2),
        max: Math.max(v1, v2)
      };
    }

    // Single number with optional words: "<=8000", "8000", "under 8000"
    const singleMatch = clean.match(/^(?:<=?|<|under|max|around|approx)?\s*(\d+(?:\.\d+)?)$/);
    if (singleMatch) {
      return {
        type: 'single',
        value: parseFloat(singleMatch[1])
      };
    }

    const nums = clean.match(/\d+(?:\.\d+)?/g);
    if (nums && nums.length >= 2) {
      const v1 = parseFloat(nums[0]);
      const v2 = parseFloat(nums[1]);
      return {
        type: 'range',
        min: Math.min(v1, v2),
        max: Math.max(v1, v2)
      };
    } else if (nums && nums.length === 1) {
      return {
        type: 'single',
        value: parseFloat(nums[0])
      };
    }

    return null;
  }, [deferredPriceSearch]);

  // Dynamic boundary message calculation
  const boundaryMessage = useMemo(() => {
    if (!parsedPriceRange || roleVisibleListings.length === 0 || maxListingRent === 0) return '';
    if (parsedPriceRange.type === 'single') {
      if (parsedPriceRange.value > maxListingRent) {
        return 'max range of house is current listing shown';
      }
      if (parsedPriceRange.value < minListingRent) {
        return 'the minimum range of listing is current housing shown';
      }
    } else if (parsedPriceRange.type === 'range') {
      if (parsedPriceRange.min > maxListingRent || parsedPriceRange.max > maxListingRent) {
        return 'max range of house is current listing shown';
      }
      if (parsedPriceRange.max < minListingRent || parsedPriceRange.min < minListingRent) {
        return 'the minimum range of listing is current housing shown';
      }
    }
    return '';
  }, [parsedPriceRange, minListingRent, maxListingRent, roleVisibleListings.length]);

  // Count active filters
  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (selectedBudget !== 'all') count++;
    if (canViewAllRooms && statusFilter !== 'all') count++;
    if (filters.noLandlordOnly) count++;
    if (filters.electricityBackup) count++;
    if (filters.acRoom) count++;
    if (filters.waterGeyser) count++;
    if (searchQuery.trim()) count++;
    if (priceSearch.trim()) count++;
    return count;
  }, [selectedBudget, canViewAllRooms, statusFilter, filters, searchQuery, priceSearch]);

  // Reset filters
  const handleResetFilters = () => {
    setSelectedBudget('all');
    setStatusFilter('all');
    setSearchQuery('');
    setPriceSearch('');
    setSortBy('price-asc');
    setFilters({
      noLandlordOnly: false,
      electricityBackup: false,
      acRoom: false,
      waterGeyser: false
    });
    if (typeof window !== 'undefined' && isRoomsPage && window.location.search) {
      window.history.replaceState({}, '', '/rooms');
    }
  };

  // Filtered and sorted listings
  const filteredListings = useMemo(() => {
    const filtered = roleVisibleListings.filter(room => {
      const roomRent = Number(room.rentAmount) || 0;

      // 1. Price Range Search filtering & boundary handling
      if (parsedPriceRange) {
        if (boundaryMessage === 'max range of house is current listing shown') {
          // User entered price greater than max listing -> show max rent house instead
          if (roomRent !== maxListingRent) return false;
        } else if (boundaryMessage === 'the minimum range of listing is current housing shown') {
          // User entered price below least budget range -> show least housing
          if (roomRent !== minListingRent) return false;
        } else if (parsedPriceRange.type === 'single') {
          if (roomRent > parsedPriceRange.value) return false;
        } else if (parsedPriceRange.type === 'range') {
          if (roomRent < parsedPriceRange.min || roomRent > parsedPriceRange.max) return false;
        }
      }

      // 2. Budget tier: Standard (<= 8000), Comfort / AC (> 8000)
      if (selectedBudget === 'standard') {
        if (roomRent > 8000) return false;
      } else if (selectedBudget === 'premium') {
        if (roomRent <= 8000) return false;
      }

      // 3. Status filter (Exclusive to authenticated Agents & Admins)
      if (canViewAllRooms) {
        const available = isRoomAvailable(room);
        if (statusFilter === 'available' && !available) {
          return false;
        }
        if (statusFilter === 'occupied' && available) {
          return false;
        }
      }

      // 4. Specific student checkboxes
      if (filters.noLandlordOnly && room.landlordAtPG === true) {
        return false;
      }
      if (filters.electricityBackup && !room.electricityBackup) {
        return false;
      }
      if (filters.acRoom && !room.acRoom) {
        return false;
      }
      if (filters.waterGeyser && !room.waterGeyser) {
        return false;
      }

      // 5. Search query (uses deferred value for zero input latency)
      if (deferredSearchQuery.trim()) {
        const query = deferredSearchQuery.toLowerCase();
        const matchesTitle = room.title?.toLowerCase().includes(query);
        const matchesDesc = room.description?.toLowerCase().includes(query);
        const matchesAddress = room.address?.toLowerCase().includes(query);
        const matchesAgent = room.agentName?.toLowerCase().includes(query);
        const matchesCategory = room.customCategories?.some(cat => 
          cat.toLowerCase().includes(query)
        );

        if (!matchesTitle && !matchesDesc && !matchesAddress && !matchesCategory && !matchesAgent) {
          return false;
        }
      }

      return true;
    });

    // Apply ascending/descending order of price function
    if (sortBy === 'price-asc') {
      return sortRoomsByPriceAsc(filtered);
    }
    if (sortBy === 'price-desc') {
      return sortRoomsByPriceDesc(filtered);
    }
    return filtered;
  }, [
    roleVisibleListings,
    canViewAllRooms,
    parsedPriceRange,
    boundaryMessage,
    maxListingRent,
    minListingRent,
    selectedBudget,
    statusFilter,
    filters,
    deferredSearchQuery,
    sortBy
  ]);

  // Group filtered listings into 6 stacked vertical price-tier carousels (₹5k to ₹10k)
  const priceTierSections = useMemo(() => {
    const orderedTiers = sortBy === 'price-desc' ? [...PRICE_TIERS].reverse() : PRICE_TIERS;
    return orderedTiers
      .map((tier) => ({
        tier,
        rooms: filteredListings.filter((room) => tier.match(Number(room.rentAmount) || 0))
      }))
      .filter((section) => section.rooms.length > 0);
  }, [filteredListings, sortBy]);

  // Stable memoized callbacks so React.memo on PriceTierCarousel & RoomCard avoids redundant re-renders
  const handleWatchVideo = useCallback((room) => {
    setActiveVideoRoom(room);
    if (room?.id) {
      setRecentRooms(recordRecentRoom(room));
    }
  }, []);

  const handleEditRoom = useCallback((room) => {
    setRoomToEdit(room);
  }, []);

  // Handler when new room is added
  const handleRoomAdded = useCallback((newRoom) => {
    setListings(prev => [newRoom, ...prev]);
    setSelectedRoom(newRoom);
    invalidateListingsCache();
  }, []);

  // Handler to update room status (Available / Occupied / Reserved)
  const handleUpdateRoomStatus = useCallback(async (roomId, newStatus) => {
    try {
      const res = await fetch(`/api/listings/${roomId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      const data = await res.json();
      if (data.success) {
        const nextRoom = data.data;
        setListings(prev =>
          prev.map(item =>
            item.id === roomId
              ? (nextRoom || { ...item, status: newStatus, isBooked: newStatus !== 'available' })
              : item
          )
        );
        setSelectedRoom(prev =>
          prev?.id === roomId
            ? (nextRoom || { ...prev, status: newStatus, isBooked: newStatus !== 'available' })
            : prev
        );
        await invalidateListingsCache();
      } else {
        alert(data.message || 'Error updating status');
      }
    } catch (err) {
      console.error(err);
      alert('Could not connect to server to update status');
    }
  }, []);

  // Immediately remove a deleted listing from local state/cache and invalidate PWA/SW API caches
  const handleListingDeletedLocally = useCallback(async (id) => {
    setListings(prev => prev.filter(item => item.id !== id));
    setRecentRooms(removeRecentRoom(id));
    setSelectedRoom(prev => (prev?.id === id ? null : prev));
    setActiveVideoRoom(prev => (prev?.id === id ? null : prev));
    await invalidateListingsCache();
    if (isAdmin) {
      fetchPendingCount();
    }
  }, [isAdmin]);

  // Open clear confirmation dialog before permanently deleting a listing across Cloudinary + Neon Postgres
  const handleDeleteListing = useCallback((idOrRoom) => {
    const targetRoom = typeof idOrRoom === 'object' && idOrRoom !== null
      ? idOrRoom
      : listings.find(item => item.id === idOrRoom) || { id: idOrRoom, title: 'this room listing' };
    setRoomPendingDelete(targetRoom);
  }, [listings]);

  // Execute strict atomic-style cascade DELETE /api/listings/:id
  const confirmDeleteListing = useCallback(async () => {
    if (!roomPendingDelete || isDeletingListing) return;
    const targetId = roomPendingDelete.id;
    const targetTitle = roomPendingDelete.title || 'Room listing';
    setIsDeletingListing(true);

    try {
      const res = await fetch(`/api/listings/${targetId}`, {
        method: 'DELETE',
        cache: 'no-store'
      });

      if (res.status === 204) {
        setRoomPendingDelete(null);
        await handleListingDeletedLocally(targetId);
        showToast({
          type: 'success',
          title: 'Listing Permanently Deleted',
          message: `"${targetTitle}", its 3-part video walkthrough, and photos were removed from Neon Postgres and Cloudinary.`
        });
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        setRoomPendingDelete(null);
        await handleListingDeletedLocally(targetId);
        showToast({
          type: 'success',
          title: 'Listing Permanently Deleted',
          message: data.message || `"${targetTitle}", its 3-part video walkthrough, and photos were removed from Neon Postgres and Cloudinary.`
        });
      } else {
        showToast({
          type: 'error',
          title: 'Deletion Failed',
          message: data.message || data.error || `Could not delete "${targetTitle}" (HTTP ${res.status}).`
        });
      }
    } catch (err) {
      console.error('Error deleting listing:', err);
      showToast({
        type: 'error',
        title: 'Deletion Failed',
        message: 'Could not reach the backend server to complete Cloudinary and Neon Postgres deletion.'
      });
    } finally {
      setIsDeletingListing(false);
    }
  }, [roomPendingDelete, isDeletingListing, handleListingDeletedLocally, showToast]);

  // Agent Deletion Request Handlers
  const handleOpenDeleteRequest = useCallback((room) => {
    setRoomToDeleteRequest(room);
  }, []);

  const handleDeleteRequestSubmitted = useCallback((roomId) => {
    setListings(prev =>
      prev.map(item => item.id === roomId ? { ...item, hasPendingDeleteRequest: true } : item)
    );
    if (isAdmin) {
      fetchPendingCount();
    }
  }, [isAdmin]);

  // Handle pin select on map (Admin & House Agent): opens map & enables direct GPS re-pinning for editable rooms
  const handleSelectMapPin = useCallback((room) => {
    if (!isAdmin && !isAgent) return;
    setSelectedRoom(room);
    if (canManageRoom(room)) {
      setRepinningRoom(room);
    } else {
      setRepinningRoom(null);
    }
    setViewMode(prev => (prev === 'grid' ? 'split' : prev));
  }, [isAdmin, isAgent, canManageRoom]);

  const handleStartRepin = useCallback((room) => {
    if (!canManageRoom(room)) return;
    setSelectedRoom(room);
    setRepinningRoom(room);
  }, [canManageRoom]);

  const handleCancelRepin = useCallback(() => {
    setRepinningRoom(null);
  }, []);

  // Stable modal openers/closers so background memoized chrome (Navbar, FilterBar, MapView, FloatingAgentWidget) never re-renders unnecessarily
  const handleOpenAddModal = useCallback(() => {
    if (!isAuthenticated) openAuthModal();
    else setIsAddModalOpen(true);
  }, [isAuthenticated, openAuthModal]);

  const handleOpenBecomeAgent = useCallback(() => {
    setIsBecomeAgentOpen(true);
  }, []);

  const handleOpenContactSupport = useCallback((topic = 'dispute') => {
    setContactSupportState({ open: true, topic: typeof topic === 'string' ? topic : 'dispute' });
  }, []);

  const handleCloseContactSupport = useCallback(() => {
    setContactSupportState((prev) => ({ ...prev, open: false }));
  }, []);

  const handleCloseAddModal = useCallback(() => setIsAddModalOpen(false), []);
  const handleCloseVideoModal = useCallback(() => setActiveVideoRoom(null), []);
  const handleCloseBecomeAgent = useCallback(() => setIsBecomeAgentOpen(false), []);
  const handleCloseDeleteRequest = useCallback(() => setRoomToDeleteRequest(null), []);
  const handleCloseEditRoom = useCallback(() => setRoomToEdit(null), []);

  // Main Admin & House Agent have access to interactive map view modes
  const canAccessMap = isAdmin || isAgent;
  const effectiveViewMode = canAccessMap ? viewMode : 'grid';

  return (
    <div className={`relative min-h-[100dvh] w-full flex flex-col selection:bg-[#ED3A56]/15 selection:text-[#1F2937] dark:selection:bg-[#ED3A56]/30 dark:selection:text-white ${
      isPublicEditorialPage ? 'pb-0 bg-[#FFFFFF] dark:bg-[#0B1120] text-[#1F2937] dark:text-[#F8FAFC]' : 'pb-[calc(6rem+env(safe-area-inset-bottom))] ' + (isAgent ? 'offcampus-agent-bg text-slate-900 dark:text-slate-100' : 'offcampus-ambient-bg text-slate-900 dark:text-slate-100')
    } transition-colors duration-200`}>
      
      {/* Top Navbar with Auth & Admin Controls */}
      <Navbar
        onOpenAddModal={handleOpenAddModal}
        onOpenAuthModal={openAuthModal}
        onOpenBecomeAgent={handleOpenBecomeAgent}
        onOpenAdminPanel={openAdminPanel}
        onOpenAgentDashboard={openAgentDashboard}
        onOpenContactSupport={handleOpenContactSupport}
        pendingApplicationsCount={pendingAppsCount}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        totalListings={roleVisibleListings.length}
        isHomePage={isHomePage}
        isAboutPage={isAboutPage}
        isRoomsPage={isRoomsPage}
        onNavigateHome={navigateToHome}
        onNavigateAbout={navigateToAbout}
        onNavigateRooms={navigateToRooms}
      />

      {/* Agent Active Workspace Banner with Glowing Agent Name */}
      {isAgent && (
        <div className="bg-gradient-to-r from-blue-700 via-sky-600 to-indigo-700 text-white text-xs px-4 py-2 border-b border-sky-300/40 shadow-xs animate-in fade-in duration-300">
          <div className="max-w-7xl mx-auto flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-200 opacity-80"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-white shadow-[0_0_8px_#ffffff]"></span>
              </span>
              <span className="font-bold">
                Logged in as House Agent:{' '}
                <span className="font-black text-white px-2 py-0.5 rounded-md bg-white/20 border border-white/30 drop-shadow-[0_0_10px_rgba(255,255,255,0.95)] animate-pulse">
                  {user?.name}
                </span>
              </span>
              <span className="hidden md:inline text-sky-200">•</span>
              <span className="hidden md:inline text-sky-100 font-medium">
                Light Blue Agent Workspace active. You have permissions to add video room tours & manage room availability.
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={openAgentDashboard}
                className="px-3 py-1 bg-white/15 hover:bg-white/25 text-white border border-white/30 font-bold rounded-lg text-[11px] transition-all cursor-pointer flex items-center gap-1"
              >
                <span>Account & Password</span>
              </button>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(true)}
                className="px-3 py-1 bg-white hover:bg-sky-50 text-blue-900 font-black rounded-lg text-[11px] shadow-sm transition-all cursor-pointer flex items-center gap-1.5"
              >
                <span>+ Add Room Tour</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {isHomePage ? (
        <HomePage
          listings={roleVisibleListings}
          recentRooms={recentRooms}
          loading={loading}
          onNavigateRooms={navigateToRooms}
          onNavigateAbout={navigateToAbout}
          onOpenBecomeAgent={handleOpenBecomeAgent}
          onOpenAuthModal={openAuthModal}
          onOpenAddModal={handleOpenAddModal}
          isAuthenticated={isAuthenticated}
          canViewAllRooms={canViewAllRooms}
        />
      ) : isAboutPage ? (
        <AboutPage
          onNavigateHome={navigateToHome}
          onNavigateRooms={navigateToRooms}
          onOpenContactSupport={handleOpenContactSupport}
          onOpenBecomeAgent={handleOpenBecomeAgent}
          onOpenAuthModal={openAuthModal}
          onOpenAddModal={handleOpenAddModal}
          isAuthenticated={isAuthenticated}
        />
      ) : (
        <>
          {/* Filter and Amenities Control Bar */}
          <FilterBar
            selectedBudget={selectedBudget}
            setSelectedBudget={setSelectedBudget}
            statusFilter={statusFilter}
            setStatusFilter={setStatusFilter}
            canManageStatusFilter={canViewAllRooms}
            filters={filters}
            setFilters={setFilters}
            priceSearch={priceSearch}
            setPriceSearch={setPriceSearch}
            priceBoundaryMessage={boundaryMessage}
            minListingRent={minListingRent}
            maxListingRent={maxListingRent}
            sortBy={sortBy}
            setSortBy={setSortBy}
            onResetFilters={handleResetFilters}
            activeFilterCount={activeFilterCount}
          />

          {/* Main Content Area (overflow-x-clip lives here on sibling <main>, never on sticky <header> ancestors) */}
          <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 overflow-x-clip">
        
        {/* Dynamic Boundary Notice when price search exceeds max or min listing */}
        {boundaryMessage && (
          <div className="mb-5 bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-950/50 dark:to-orange-950/40 border border-amber-300 dark:border-amber-500/30 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-amber-950 dark:text-amber-100 shadow-xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-9 w-9 rounded-xl bg-amber-100 dark:bg-amber-500/20 flex items-center justify-center shrink-0 text-amber-700 dark:text-amber-300 shadow-2xs">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="text-xs sm:text-sm font-bold capitalize text-amber-900 dark:text-amber-200 break-words">
                  {boundaryMessage}
                </p>
                <p className="text-[11px] text-amber-700 dark:text-amber-300/80 font-medium mt-0.5">
                  Available listing prices range from ₹{minListingRent.toLocaleString()} to ₹{maxListingRent.toLocaleString()} / month.
                </p>
              </div>
            </div>
            <button
              onClick={() => setPriceSearch('')}
              className="min-h-[44px] sm:min-h-0 text-xs font-bold text-amber-800 hover:text-amber-950 bg-amber-100 hover:bg-amber-200 dark:text-amber-200 dark:bg-amber-500/20 dark:hover:bg-amber-500/30 px-3.5 py-2 rounded-xl shrink-0 transition-colors cursor-pointer"
            >
              Reset Price
            </button>
          </div>
        )}
        
        {/* Loading State */}
        {loading && (
          <div className="flex flex-col items-center justify-center py-20 text-slate-500 dark:text-slate-400 gap-3">
            <RefreshCw className="w-8 h-8 animate-spin text-blue-600 dark:text-[#10B981]" />
            <p className="text-sm font-semibold">Loading student rooms & map pins...</p>
          </div>
        )}

        {/* Error State */}
        {!loading && error && (
          <div className="p-6 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-500/30 rounded-2xl max-w-lg mx-auto text-center space-y-3">
            <AlertCircle className="w-8 h-8 text-red-600 dark:text-red-400 mx-auto" />
            <h3 className="font-bold text-red-900 dark:text-red-200">Unable to load rooms</h3>
            <p className="text-xs text-red-700 dark:text-red-300">{error}</p>
            <button
              onClick={fetchListings}
              className="px-4 py-2 bg-red-600 hover:bg-red-700 dark:bg-red-500 dark:hover:bg-red-400 dark:text-slate-950 dark:font-bold text-white rounded-xl text-xs font-semibold cursor-pointer"
            >
              Try Again
            </button>
          </div>
        )}

        {/* Empty State */}
        {!loading && !error && filteredListings.length === 0 && (
          <div className="text-center py-16 px-4 bg-white dark:bg-[#141D2F] rounded-3xl border border-slate-200 dark:border-white/[0.08] max-w-md mx-auto">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 dark:bg-[#10B981]/15 dark:text-[#10B981] flex items-center justify-center mx-auto mb-3">
              <Filter className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">No rooms match your filters</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-4">
              Try broadening your budget, clearing status filters, or unchecking some amenities.
            </p>
            <button
              onClick={handleResetFilters}
              className="px-4 py-2 bg-blue-600 text-white dark:bg-[#10B981] dark:text-[#052E16] dark:font-bold rounded-xl text-xs font-semibold hover:bg-blue-700 dark:hover:bg-emerald-400 transition-all cursor-pointer"
            >
              Clear All Filters
            </button>
          </div>
        )}

        {/* Listings Display: GRID VIEW */}
        {!loading && !error && filteredListings.length > 0 && effectiveViewMode === 'grid' && (
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Showing <strong className="text-slate-800 dark:text-slate-100">{filteredListings.length}</strong> verified rooms
                {statusFilter !== 'all' && (
                  <span className="ml-1 text-blue-600 dark:text-[#10B981] font-bold">({statusFilter.toUpperCase()})</span>
                )}
              </p>

              {/* Price Sort Controls (Desktop only — mobile already has 1-tap sort in FilterBar) */}
              <div className="hidden sm:flex flex-wrap items-center gap-1.5 bg-white/90 border border-slate-200/90 dark:bg-[#141D2F] dark:border-white/[0.08] shadow-2xs p-1 rounded-xl w-auto">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 px-1.5 flex items-center gap-1">
                  Sort:
                </span>
                <button
                  onClick={() => setSortBy('price-asc')}
                  className={`flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                    sortBy === 'price-asc'
                      ? 'bg-blue-600 text-white dark:bg-[#10B981] dark:text-[#052E16] shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white'
                  }`}
                  title="Arrange rooms in ascending order of price (Low to High)"
                >
                  <ArrowUpNarrowWide className="w-3.5 h-3.5 shrink-0" />
                  <span>Low to High</span>
                </button>
                <button
                  onClick={() => setSortBy('price-desc')}
                  className={`flex-1 sm:flex-none min-h-[44px] sm:min-h-0 px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                    sortBy === 'price-desc'
                      ? 'bg-blue-600 text-white dark:bg-[#10B981] dark:text-[#052E16] shadow-xs'
                      : 'text-slate-700 hover:bg-slate-100 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-white/[0.06] dark:hover:text-white'
                  }`}
                  title="Arrange rooms in descending order of price (High to Low)"
                >
                  <ArrowDownWideNarrow className="w-3.5 h-3.5 shrink-0" />
                  <span>High to Low</span>
                </button>
              </div>
            </div>
            <div className="space-y-5 sm:space-y-6">
              {priceTierSections.map(({ tier, rooms }) => (
                <PriceTierCarousel
                  key={tier.id}
                  tier={tier}
                  rooms={rooms}
                  selectedRoomId={selectedRoom?.id}
                  onWatchVideo={handleWatchVideo}
                  onSelectMapPin={handleSelectMapPin}
                  onDeleteListing={handleDeleteListing}
                  onRequestDeleteListing={handleOpenDeleteRequest}
                  onUpdateStatus={handleUpdateRoomStatus}
                  onEditRoom={handleEditRoom}
                />
              ))}
            </div>
          </div>
        )}

        {/* Listings Display: SPLIT VIEW (List + Interactive Map) - Admin & House Agent */}
        {!loading && !error && filteredListings.length > 0 && effectiveViewMode === 'split' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-[calc(100dvh-220px)] min-h-[480px]">
            {/* Scrollable Room Cards (Left) */}
            <div className="lg:col-span-6 overflow-y-auto pr-2 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Showing <strong className="text-slate-800 dark:text-slate-100">{filteredListings.length}</strong> rooms with GPS pins
                </p>
                <button
                  onClick={() => setSortBy(prev => prev === 'price-asc' ? 'price-desc' : 'price-asc')}
                  className="px-2.5 py-1 rounded-lg text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 dark:bg-[#141D2F] dark:hover:bg-[#1b2740] dark:text-slate-200 dark:border dark:border-white/[0.08] flex items-center gap-1 cursor-pointer transition-colors"
                  title="Toggle price order"
                >
                  <ArrowUpDown className="w-3 h-3 text-blue-600 dark:text-[#10B981]" />
                  <span>{sortBy === 'price-asc' ? 'Price: Low → High' : 'Price: High → Low'}</span>
                </button>
              </div>
              {filteredListings.map(room => (
                <RoomCard
                  key={room.id}
                  room={room}
                  isSelected={selectedRoom?.id === room.id}
                  onWatchVideo={handleWatchVideo}
                  onSelectMapPin={handleSelectMapPin}
                  onDeleteListing={handleDeleteListing}
                  onRequestDeleteListing={handleOpenDeleteRequest}
                  onUpdateStatus={handleUpdateRoomStatus}
                  onEditRoom={handleEditRoom}
                />
              ))}
            </div>

            {/* Sticky Interactive Map (Right — lazy loaded) */}
            <div className="lg:col-span-6 h-full sticky top-24">
              <Suspense
                fallback={
                  <div className="w-full h-full rounded-2xl bg-slate-100 dark:bg-[#141D2F] border border-slate-200 dark:border-white/[0.08] flex items-center justify-center text-xs font-semibold text-slate-500 dark:text-slate-400 gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin text-blue-600 dark:text-[#10B981]" />
                    Loading interactive map...
                  </div>
                }
              >
                <MapView
                  rooms={filteredListings}
                  selectedRoom={selectedRoom}
                  onSelectRoom={setSelectedRoom}
                  onWatchVideo={handleWatchVideo}
                  hideSearchWidget={isAdmin || isAgent}
                  repinningRoom={repinningRoom}
                  onStartRepin={handleStartRepin}
                  onCancelRepin={handleCancelRepin}
                  onSaveRepin={handleSaveRoomPin}
                  canManageRoom={canManageRoom}
                />
              </Suspense>
            </div>
          </div>
        )}

        {/* Listings Display: FULL MAP VIEW - Admin & House Agent */}
        {!loading && !error && effectiveViewMode === 'map' && (
          <div className="h-[calc(100dvh-220px)] min-h-[480px] relative">
            <Suspense
              fallback={
                <div className="w-full h-full rounded-2xl bg-slate-100 dark:bg-[#141D2F] border border-slate-200 dark:border-white/[0.08] flex items-center justify-center text-xs font-semibold text-slate-500 dark:text-slate-400 gap-2">
                  <RefreshCw className="w-4 h-4 animate-spin text-blue-600 dark:text-[#10B981]" />
                  Loading interactive map...
                </div>
              }
            >
              <MapView
                rooms={filteredListings}
                selectedRoom={selectedRoom}
                onSelectRoom={setSelectedRoom}
                onWatchVideo={handleWatchVideo}
                repinningRoom={repinningRoom}
                onStartRepin={handleStartRepin}
                onCancelRepin={handleCancelRepin}
                onSaveRepin={handleSaveRoomPin}
                canManageRoom={canManageRoom}
              />
            </Suspense>
          </div>
        )}

          </main>
        </>
      )}

      {/* Floating Widgets (WhatsApp on all pages; Admin/Agent Map Switcher ONLY on /rooms) */}
      <FloatingAgentWidget
        viewMode={viewMode}
        setViewMode={setViewMode}
        onOpenAddModal={handleOpenAddModal}
        isHomePage={isPublicEditorialPage}
      />

      {/* Cross-Platform PWA Install Prompt (Android, iOS Safari, Desktop) */}
      <InstallAppBanner isHomePage={isPublicEditorialPage} />

      {/* Lazy-Loaded Portal Modals (Mounted on-demand into #offcampus-portal-root) */}
      <Suspense fallback={null}>
        {/* Add Room Tour Modal (Agent / Admin Upload — unmounts immediately if session expires) */}
        {isAuthenticated && isAddModalOpen && (
          <AddRoomModal
            isOpen={isAddModalOpen}
            onClose={handleCloseAddModal}
            onRoomAdded={handleRoomAdded}
            existingListings={listings}
          />
        )}

        {/* Video Tour Walkthrough Modal */}
        {activeVideoRoom && (
          <VideoPlayerModal
            room={activeVideoRoom}
            onClose={handleCloseVideoModal}
          />
        )}

        {/* Sign In Overlay Modal (Renders cleanly over the normal public housing view via Portal tier: auth) */}
        {isAuthModalOpen && (
          <AuthModal
            isOpen={isAuthModalOpen}
            onClose={closeAuthModal}
            onOpenBecomeAgent={handleOpenBecomeAgent}
          />
        )}

        {/* Become a House Agent Modal (Public Application) */}
        {isBecomeAgentOpen && (
          <BecomeAgentModal
            isOpen={isBecomeAgentOpen}
            onClose={handleCloseBecomeAgent}
            onApplicationSubmitted={() => {
              if (isAdmin) fetchPendingCount();
            }}
          />
        )}

        {/* Main Admin Management Panel (Strictly gated by active Admin session — unmounts completely on expiry) */}
        {isAdmin && isAdminPanelOpen && (
          <AdminPanelModal
            key={sessionResetNonce}
            isOpen={isAdminPanelOpen}
            onClose={closeAdminPanel}
            listings={listings}
            onUpdateRoomStatus={handleUpdateRoomStatus}
            onRefreshListings={fetchListings}
            onRoomUpdated={handleRoomUpdated}
            onListingDeleted={handleListingDeletedLocally}
            onShowToast={showToast}
          />
        )}

        {/* House Agent Dashboard Modal (Change Number & Password + My Listings) */}
        {isAgent && isAgentDashboardOpen && (
          <AgentDashboardModal
            key={sessionResetNonce}
            isOpen={isAgentDashboardOpen}
            onClose={closeAgentDashboard}
            listings={listings}
            onOpenAddModal={handleOpenAddModal}
            onRefreshListings={fetchListings}
            onEditRoom={handleEditRoom}
          />
        )}

        {/* Delete Request Modal (Agent Deletion Approval Workflow) */}
        {isAuthenticated && roomToDeleteRequest && (
          <DeleteRequestModal
            isOpen={Boolean(roomToDeleteRequest)}
            onClose={handleCloseDeleteRequest}
            room={roomToDeleteRequest}
            onRequestSubmitted={handleDeleteRequestSubmitted}
          />
        )}

        {/* Edit Room Details Modal */}
        {isAuthenticated && roomToEdit && (
          <EditRoomModal
            isOpen={Boolean(roomToEdit)}
            room={roomToEdit}
            onClose={handleCloseEditRoom}
            onRoomUpdated={handleRoomUpdated}
          />
        )}

        {/* Contact Support & Dispute Resolution Desk Modal */}
        {contactSupportState.open && (
          <ContactSupportModal
            key={contactSupportState.topic}
            isOpen={contactSupportState.open}
            initialTopic={contactSupportState.topic}
            onClose={handleCloseContactSupport}
            onTicketSubmitted={() => {
              if (isAdmin) fetchPendingCount();
            }}
          />
        )}
      </Suspense>

      {/* Permanent Listing Deletion Confirmation Modal (Web & PWA) */}
      <ModalPortal
        isOpen={Boolean(roomPendingDelete)}
        tier="nested"
        onClose={() => {
          if (!isDeletingListing) setRoomPendingDelete(null);
        }}
        closeOnEscape={!isDeletingListing}
      >
        {roomPendingDelete && (
          <div
            role="alertdialog"
            aria-modal="true"
            aria-label="Confirm Permanent Listing Deletion"
            onClick={(e) => {
              if (!isDeletingListing && e.target === e.currentTarget) {
                setRoomPendingDelete(null);
              }
            }}
            className="fixed inset-0 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in"
          >
            <div className="bg-white dark:bg-[#141D2F] text-slate-900 dark:text-slate-100 rounded-3xl p-5 sm:p-6 max-w-md w-full shadow-2xl border border-rose-200 dark:border-rose-500/30 space-y-4 animate-in zoom-in-95">
              <div className="flex items-start gap-3">
                <div className="h-11 w-11 rounded-2xl bg-rose-100 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="text-base font-black text-slate-900 dark:text-white leading-tight">
                    Permanently Delete Room Listing?
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 truncate">
                    {roomPendingDelete.title || roomPendingDelete.id}
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-900 dark:text-rose-200 leading-relaxed space-y-1.5">
                <p className="font-bold">
                  This action cannot be undone.
                </p>
                <p>
                  The room listing, its <strong>3-part video walkthrough (Sleeping Room, Kitchen, Washing Room)</strong>, and all <strong>photos</strong> will be permanently deleted from <strong>Neon PostgreSQL</strong> and <strong>Cloudinary</strong>.
                </p>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRoomPendingDelete(null)}
                  disabled={isDeletingListing}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={confirmDeleteListing}
                  disabled={isDeletingListing}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-md shadow-rose-600/25 transition-all cursor-pointer disabled:opacity-50"
                >
                  {isDeletingListing ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Deleting Media &amp; DB...</span>
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Permanently Delete</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}
      </ModalPortal>

      {/* Global Status / Error Toast Notification (renders above all modals) */}
      <ModalPortal isOpen={Boolean(toast)} tier="critical" closeOnEscape={false}>
        {toast && (
          <div className="fixed bottom-4 right-4 left-4 sm:left-auto sm:max-w-sm pointer-events-none flex justify-end">
            <div
              role="status"
              aria-live="polite"
              className={`pointer-events-auto w-full rounded-2xl p-3.5 shadow-2xl border flex items-start gap-2.5 animate-in fade-in slide-in-from-bottom-4 ${
                toast.type === 'error'
                  ? 'bg-rose-950 text-rose-50 border-rose-500/50'
                  : 'bg-[#141D2F] text-emerald-50 border-[#10B981]/45'
              }`}
            >
              {toast.type === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[#10B981] shrink-0 mt-0.5" />
              )}
              <div className="min-w-0 flex-1 text-xs">
                <p className="font-extrabold leading-tight">{toast.title}</p>
                <p className="text-[11px] opacity-90 mt-0.5 leading-snug break-words">{toast.message}</p>
              </div>
              <button
                type="button"
                onClick={() => setToast(null)}
                aria-label="Dismiss notification"
                className="p-1 rounded-lg hover:bg-white/10 text-white/70 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </ModalPortal>

      {/* Instant Session Revocation & Auto-Logout Modal (Portal tier: critical) */}
      <ModalPortal isOpen={Boolean(revocationNotice)} tier="critical" closeOnEscape={false}>
        {revocationNotice && (
          <div
            role="alertdialog"
            aria-modal="true"
            className="fixed inset-0 flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-sm animate-in fade-in"
          >
            <div className="bg-white dark:bg-[#141D2F] rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl border border-red-100 dark:border-rose-500/30 text-center space-y-4 animate-in zoom-in-95">
              <div className="w-14 h-14 rounded-2xl bg-red-50 dark:bg-rose-500/15 text-red-600 dark:text-rose-400 flex items-center justify-center mx-auto shadow-inner">
                <ShieldAlert className="w-8 h-8 animate-pulse text-red-600 dark:text-rose-400" />
              </div>
              
              <div>
                <h3 className="text-lg font-black text-slate-900 dark:text-slate-50">
                  {revocationNotice.code === 'ACCOUNT_SUSPENDED' 
                    ? 'Agent Account Suspended' 
                    : revocationNotice.code === 'ACCOUNT_REMOVED'
                    ? 'Agent Account Removed'
                    : 'Session Terminated'}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
                  {revocationNotice.message}
                </p>
              </div>

              {revocationNotice.reason && (
                <div className="p-3.5 bg-red-50/80 dark:bg-rose-950/40 rounded-2xl border border-red-200/60 dark:border-rose-500/30 text-left text-xs text-red-900 dark:text-rose-200 space-y-1">
                  <span className="font-bold block text-[10px] uppercase tracking-wider text-red-700 dark:text-rose-300">Reason for Action:</span>
                  <p className="italic font-medium">"{revocationNotice.reason}"</p>
                </div>
              )}

              {revocationNotice.suspendedUntil && (
                <p className="text-[11px] text-amber-800 dark:text-amber-200 font-semibold bg-amber-50 dark:bg-amber-500/15 py-2 px-3 rounded-xl border border-amber-200/80 dark:border-amber-400/30">
                  ⏳ Suspended until: <strong className="text-amber-950 dark:text-amber-100">{new Date(revocationNotice.suspendedUntil).toLocaleString()}</strong>
                </p>
              )}

              <div className="pt-2 flex flex-col gap-2">
                <a
                  href="https://wa.me/919041543868?text=Hello%20Admin,%20my%20agent%20session%20was%20revoked.%20I%20would%20like%20to%20inquire%20regarding%20my%20account."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 dark:bg-[#10B981] dark:hover:bg-emerald-400 dark:text-[#052E16] text-white font-bold text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-600/20 transition-all cursor-pointer"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Contact Main Admin (+91 9041543868)</span>
                </a>

                <button
                  onClick={() => {
                    clearRevocationNotice();
                    openAuthModal();
                  }}
                  className="w-full py-2 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-slate-700 dark:text-slate-200 font-bold text-xs transition-all cursor-pointer"
                >
                  Back to Sign In
                </button>
              </div>
            </div>
          </div>
        )}
      </ModalPortal>

    </div>
  );
}
