import React, { useState, useEffect, useMemo, useCallback, useDeferredValue, lazy, Suspense } from 'react';
import Navbar from './components/Navbar';
import FilterBar from './components/FilterBar';
import RoomCard from './components/RoomCard';
import FloatingAgentWidget from './components/FloatingAgentWidget';
import InstallAppBanner from './components/InstallAppBanner';
import ModalPortal from './components/ModalPortal';
import PriceTierCarousel from './components/PriceTierCarousel';
import { PRICE_TIERS } from './constants/priceTiers';
import { useAuth } from './context/AuthContext';
import { 
  AlertCircle, 
  RefreshCw, 
  Filter, 
  ShieldAlert, 
  MessageCircle,
  ArrowUpDown,
  ArrowUpNarrowWide,
  ArrowDownWideNarrow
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
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters state
  const [selectedBudget, setSelectedBudget] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'available' | 'occupied'
  const [searchQuery, setSearchQuery] = useState('');
  const [priceSearch, setPriceSearch] = useState('');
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

  const [filters, setFilters] = useState({
    noLandlordOnly: false,
    electricityBackup: false,
    acRoom: false,
    waterGeyser: false
  });

  // UI / View State
  const [viewMode, setViewMode] = useState('grid'); // 'grid' | 'split' | 'map'
  const [selectedRoom, setSelectedRoom] = useState(null);
  const [activeVideoRoom, setActiveVideoRoom] = useState(null);

  // Local non-auth modals state (AuthModal & AdminPanelModal live in centralized AuthSessionContext)
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isBecomeAgentOpen, setIsBecomeAgentOpen] = useState(false);
  const [roomToDeleteRequest, setRoomToDeleteRequest] = useState(null);
  const [roomToEdit, setRoomToEdit] = useState(null);

  // Handle room update from Edit modal
  const handleRoomUpdated = (updatedRoom) => {
    setListings(prev => prev.map(l => l.id === updatedRoom.id ? updatedRoom : l));
  };

  // Pending agent applications & deletion requests count for Admin badge
  const [pendingAppsCount, setPendingAppsCount] = useState(0);

  // Fetch listings from API
  const fetchListings = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/listings');
      const data = await res.json();
      if (data.success) {
        setListings(data.data || []);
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

  // Fetch pending applications, deletion requests, and agent credential-change flags count if Admin
  const fetchPendingCount = async () => {
    try {
      const [appsRes, delRes, alertsRes] = await Promise.all([
        fetch('/api/agent-applications'),
        fetch('/api/delete-requests'),
        fetch('/api/admin/credential-alerts')
      ]);
      const [appsData, delData, alertsData] = await Promise.all([
        appsRes.json(),
        delRes.json(),
        alertsRes.ok ? alertsRes.json() : Promise.resolve({ success: false, data: [] })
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
      setRoomToDeleteRequest(null);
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
  }, []);

  const handleEditRoom = useCallback((room) => {
    setRoomToEdit(room);
  }, []);

  // Handler when new room is added
  const handleRoomAdded = useCallback((newRoom) => {
    setListings(prev => [newRoom, ...prev]);
    setSelectedRoom(newRoom);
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
        setListings(prev =>
          prev.map(item => (item.id === roomId ? { ...item, status: newStatus } : item))
        );
        setSelectedRoom(prev => (prev?.id === roomId ? { ...prev, status: newStatus } : prev));
      } else {
        alert(data.message || 'Error updating status');
      }
    } catch (err) {
      console.error(err);
      alert('Could not connect to server to update status');
    }
  }, []);

  // Handler for deleting a listing
  const handleDeleteListing = useCallback(async (id) => {
    if (!window.confirm('Are you sure you want to delete this room listing?')) {
      return;
    }

    try {
      const res = await fetch(`/api/listings/${id}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        setListings(prev => prev.filter(item => item.id !== id));
        setSelectedRoom(prev => (prev?.id === id ? null : prev));
      } else {
        alert(data.message || 'Error deleting listing');
      }
    } catch (err) {
      console.error(err);
      alert('Failed to connect to server');
    }
  }, []);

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

  // Handle pin select on map (Admin & House Agent)
  const handleSelectMapPin = useCallback((room) => {
    if (!isAdmin && !isAgent) return;
    setSelectedRoom(room);
    setViewMode(prev => (prev === 'grid' ? 'split' : prev));
  }, [isAdmin, isAgent]);

  // Stable modal openers/closers so background memoized chrome (Navbar, FilterBar, MapView, FloatingAgentWidget) never re-renders unnecessarily
  const handleOpenAddModal = useCallback(() => {
    if (!isAuthenticated) openAuthModal();
    else setIsAddModalOpen(true);
  }, [isAuthenticated, openAuthModal]);

  const handleOpenBecomeAgent = useCallback(() => {
    setIsBecomeAgentOpen(true);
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
    <div className={`min-h-[100dvh] w-full flex flex-col selection:bg-blue-100 selection:text-blue-900 dark:selection:bg-[#10B981]/30 dark:selection:text-emerald-100 pb-[calc(6rem+env(safe-area-inset-bottom))] transition-colors duration-150 ${
      isAgent ? 'offcampus-agent-bg text-slate-900 dark:text-slate-100' : 'offcampus-ambient-bg text-slate-900 dark:text-slate-100'
    }`}>
      
      {/* Top Navbar with Auth & Admin Controls */}
      <Navbar
        onOpenAddModal={handleOpenAddModal}
        onOpenAuthModal={openAuthModal}
        onOpenBecomeAgent={handleOpenBecomeAgent}
        onOpenAdminPanel={openAdminPanel}
        onOpenAgentDashboard={openAgentDashboard}
        pendingApplicationsCount={pendingAppsCount}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        totalListings={roleVisibleListings.length}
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

              {/* Price Sort Controls */}
              <div className="flex flex-wrap items-center gap-1.5 bg-white/90 border border-slate-200/90 dark:bg-[#141D2F] dark:border-white/[0.08] shadow-2xs p-1 rounded-xl w-full sm:w-auto">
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
              />
            </Suspense>
          </div>
        )}

      </main>

      {/* Floating Widgets (WhatsApp, View Mode Switcher, Calculator) */}
      <FloatingAgentWidget
        viewMode={viewMode}
        setViewMode={setViewMode}
        onOpenAddModal={handleOpenAddModal}
      />

      {/* Cross-Platform PWA Install Prompt (Android, iOS Safari, Desktop) */}
      <InstallAppBanner />

      {/* Lazy-Loaded Portal Modals (Mounted on-demand into #offcampus-portal-root) */}
      <Suspense fallback={null}>
        {/* Add Room Tour Modal (Agent / Admin Upload — unmounts immediately if session expires) */}
        {isAuthenticated && isAddModalOpen && (
          <AddRoomModal
            isOpen={isAddModalOpen}
            onClose={handleCloseAddModal}
            onRoomAdded={handleRoomAdded}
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
      </Suspense>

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
