import React, { memo } from 'react';
import { 
  Zap, 
  Wind, 
  Flame, 
  UserX, 
  IndianRupee, 
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  X,
  ArrowUpDown
} from 'lucide-react';

function FilterBar({
  statusFilter,
  setStatusFilter,
  canManageStatusFilter = false,
  filters,
  setFilters,
  priceSearch,
  setPriceSearch,
  priceBoundaryMessage,
  sortBy,
  setSortBy,
  onResetFilters,
  activeFilterCount
}) {
  const handleCheckboxChange = (key) => {
    setFilters(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  return (
    <div className="relative z-10 overflow-x-clip bg-white/80 dark:bg-[#0E1626]/75 border-b border-slate-200/80 dark:border-white/[0.08] shadow-2xs transition-colors duration-150">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3 space-y-2.5">
        
        {/* Row 1: Availability Filter (Agents & Admins only) & Reset Button */}
        {(canManageStatusFilter || activeFilterCount > 0) && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100 dark:border-white/[0.08]">
            
            {/* Availability Status Filter Switcher (Exclusive to Signed-In Agents & Admins) */}
            {canManageStatusFilter && (
              <div className="grid grid-cols-3 md:flex items-center gap-1 bg-slate-100 dark:bg-[#141D2F] dark:border dark:border-white/[0.08] p-1 rounded-xl w-full md:w-auto">
                <button
                  onClick={() => setStatusFilter('all')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer text-center truncate ${
                    statusFilter === 'all'
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-[#10B981] dark:text-[#052E16] dark:font-bold'
                      : 'text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'
                  }`}
                >
                  All Rooms
                </button>
                <button
                  onClick={() => setStatusFilter('available')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 truncate ${
                    statusFilter === 'available'
                      ? 'bg-emerald-600 text-white shadow-xs dark:bg-[#10B981] dark:text-[#052E16]'
                      : 'text-emerald-700 hover:bg-emerald-50 dark:text-emerald-300 dark:hover:bg-emerald-500/15'
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-current shrink-0" />
                  <span className="truncate">Available</span>
                </button>
                <button
                  onClick={() => setStatusFilter('occupied')}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 truncate ${
                    statusFilter === 'occupied'
                      ? 'bg-rose-600 text-white shadow-xs dark:bg-rose-500 dark:text-white'
                      : 'text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-500/15'
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-current shrink-0" />
                  <span className="truncate">Booked</span>
                </button>
              </div>
            )}

            {/* Reset button */}
            {activeFilterCount > 0 && (
              <button
                onClick={onResetFilters}
                className="inline-flex items-center justify-center gap-1 text-xs font-medium text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 dark:bg-rose-500/15 dark:hover:bg-rose-500/25 dark:text-rose-300 dark:border dark:border-rose-400/25 px-3 py-1.5 rounded-full transition-colors cursor-pointer sm:ml-auto w-full sm:w-auto"
              >
                <RotateCcw className="w-3 h-3 shrink-0" />
                <span>Reset Filters ({activeFilterCount})</span>
              </button>
            )}

          </div>
        )}

        {/* Row 2: Organized 2x2 Amenity Pills Container (Mobile) + Price Sort/Search Row */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          
          {/* Amenity Filter Pills Container (2x2 Grid on Mobile < 768px, Flex Row on Desktop) */}
          <div className="grid grid-cols-2 gap-2 p-2 bg-slate-50/80 border border-slate-200/70 dark:bg-[#0E1626]/70 dark:border-white/[0.08] rounded-xl w-full md:w-auto md:flex md:flex-wrap md:items-center md:p-0 md:bg-transparent md:border-0 md:dark:bg-transparent md:dark:border-0">
            
            {/* 1. No Landlord at PG */}
            <button
              onClick={() => {
                setFilters(prev => ({
                  ...prev,
                  noLandlordOnly: !prev.noLandlordOnly
                }));
              }}
              className={`min-h-[40px] sm:min-h-0 inline-flex items-center justify-start gap-1.5 px-2.5 py-2 sm:py-1.5 rounded-lg md:rounded-xl text-xs font-semibold border transition-all cursor-pointer min-w-0 ${
                filters.noLandlordOnly
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300 ring-2 ring-emerald-500/20 shadow-xs dark:bg-[#10B981] dark:text-[#052E16] dark:border-[#10B981] dark:ring-[#10B981]/30 dark:font-bold'
                  : 'bg-white md:bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-white dark:bg-[#141D2F] dark:text-slate-200 dark:border-white/[0.08] dark:hover:bg-[#1b273e] dark:hover:border-white/15'
              }`}
            >
              <UserX className={`w-3.5 h-3.5 shrink-0 ${filters.noLandlordOnly ? 'text-emerald-600 dark:text-[#052E16]' : 'text-slate-500 dark:text-slate-400'}`} />
              <span className="truncate">No Landlord at PG</span>
              {filters.noLandlordOnly && <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-[#052E16] shrink-0 ml-auto md:ml-0.5" />}
            </button>

            {/* 2. Power Backup */}
            <button
              onClick={() => handleCheckboxChange('electricityBackup')}
              className={`min-h-[40px] sm:min-h-0 inline-flex items-center justify-start gap-1.5 px-2.5 py-2 sm:py-1.5 rounded-lg md:rounded-xl text-xs font-semibold border transition-all cursor-pointer min-w-0 ${
                filters.electricityBackup
                  ? 'bg-amber-50 text-amber-800 border-amber-300 ring-2 ring-amber-500/20 shadow-xs dark:bg-[#10B981] dark:text-[#052E16] dark:border-[#10B981] dark:ring-[#10B981]/30 dark:font-bold'
                  : 'bg-white md:bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-white dark:bg-[#141D2F] dark:text-slate-200 dark:border-white/[0.08] dark:hover:bg-[#1b273e] dark:hover:border-white/15'
              }`}
            >
              <Zap className={`w-3.5 h-3.5 shrink-0 ${filters.electricityBackup ? 'text-amber-500 fill-amber-500 dark:text-[#052E16] dark:fill-[#052E16]' : 'text-slate-500 dark:text-amber-400'}`} />
              <span className="truncate">Power Backup</span>
              {filters.electricityBackup && <CheckCircle2 className="w-3 h-3 text-amber-600 dark:text-[#052E16] shrink-0 ml-auto md:ml-0.5" />}
            </button>

            {/* 3. AC Room */}
            <button
              onClick={() => handleCheckboxChange('acRoom')}
              className={`min-h-[40px] sm:min-h-0 inline-flex items-center justify-start gap-1.5 px-2.5 py-2 sm:py-1.5 rounded-lg md:rounded-xl text-xs font-semibold border transition-all cursor-pointer min-w-0 ${
                filters.acRoom
                  ? 'bg-sky-50 text-sky-800 border-sky-300 ring-2 ring-sky-500/20 shadow-xs dark:bg-[#10B981] dark:text-[#052E16] dark:border-[#10B981] dark:ring-[#10B981]/30 dark:font-bold'
                  : 'bg-white md:bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-white dark:bg-[#141D2F] dark:text-slate-200 dark:border-white/[0.08] dark:hover:bg-[#1b273e] dark:hover:border-white/15'
              }`}
            >
              <Wind className={`w-3.5 h-3.5 shrink-0 ${filters.acRoom ? 'text-sky-600 dark:text-[#052E16]' : 'text-slate-500 dark:text-sky-400'}`} />
              <span className="truncate">AC Room</span>
              {filters.acRoom && <CheckCircle2 className="w-3 h-3 text-sky-600 dark:text-[#052E16] shrink-0 ml-auto md:ml-0.5" />}
            </button>

            {/* 4. Water Geyser */}
            <button
              onClick={() => handleCheckboxChange('waterGeyser')}
              className={`min-h-[40px] sm:min-h-0 inline-flex items-center justify-start gap-1.5 px-2.5 py-2 sm:py-1.5 rounded-lg md:rounded-xl text-xs font-semibold border transition-all cursor-pointer min-w-0 ${
                filters.waterGeyser
                  ? 'bg-rose-50 text-rose-800 border-rose-300 ring-2 ring-rose-500/20 shadow-xs dark:bg-[#10B981] dark:text-[#052E16] dark:border-[#10B981] dark:ring-[#10B981]/30 dark:font-bold'
                  : 'bg-white md:bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-white dark:bg-[#141D2F] dark:text-slate-200 dark:border-white/[0.08] dark:hover:bg-[#1b273e] dark:hover:border-white/15'
              }`}
            >
              <Flame className={`w-3.5 h-3.5 shrink-0 ${filters.waterGeyser ? 'text-rose-600 dark:text-[#052E16]' : 'text-slate-500 dark:text-rose-400'}`} />
              <span className="truncate">Water Geyser</span>
              {filters.waterGeyser && <CheckCircle2 className="w-3 h-3 text-rose-600 dark:text-[#052E16] shrink-0 ml-auto md:ml-0.5" />}
            </button>

          </div>

          {/* Price Sort & Price Range Search Row (Compact single-row split on mobile portrait) */}
          <div className="grid grid-cols-12 sm:flex sm:items-center gap-2 md:ml-auto w-full md:w-auto">
            {/* Price Sort Order Toggle */}
            <button
              type="button"
              onClick={() => setSortBy(prev => prev === 'price-asc' ? 'price-desc' : 'price-asc')}
              className={`col-span-5 sm:col-span-auto min-h-[40px] sm:min-h-0 px-2.5 sm:px-3 py-2 sm:py-1.5 rounded-xl text-[11px] sm:text-xs font-bold border flex items-center justify-center gap-1 sm:gap-1.5 transition-all cursor-pointer whitespace-nowrap shadow-2xs ${
                sortBy === 'price-asc'
                  ? 'bg-blue-50 border-blue-300 text-blue-700 ring-2 ring-blue-500/20 dark:bg-[#10B981]/15 dark:border-[#10B981]/40 dark:text-[#10B981] dark:ring-[#10B981]/20'
                  : sortBy === 'price-desc'
                  ? 'bg-purple-50 border-purple-300 text-purple-700 ring-2 ring-purple-500/20 dark:bg-[#10B981] dark:border-[#10B981] dark:text-[#052E16] dark:ring-[#10B981]/30'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100 dark:bg-[#141D2F] dark:border-white/[0.08] dark:text-slate-200 dark:hover:bg-[#1b273e]'
              }`}
              title="Arrange rooms by price"
            >
              <ArrowUpDown className={`w-3.5 h-3.5 shrink-0 ${sortBy === 'price-desc' ? 'text-purple-600 dark:text-[#052E16]' : 'text-blue-600 dark:text-[#10B981]'}`} />
              <span className="sm:hidden">{sortBy === 'price-asc' ? 'Low → High' : sortBy === 'price-desc' ? 'High → Low' : 'Sort Price'}</span>
              <span className="hidden sm:inline">{sortBy === 'price-asc' ? 'Price: Low → High' : sortBy === 'price-desc' ? 'Price: High → Low' : 'Sort by Price'}</span>
            </button>

            <div className="col-span-7 sm:col-span-auto relative flex items-center w-full sm:w-auto">
              <span className="absolute left-2.5 text-slate-400 font-bold text-xs pointer-events-none flex items-center">
                <IndianRupee className="w-3.5 h-3.5 text-slate-400" />
              </span>
              <input
                type="text"
                value={priceSearch}
                onChange={(e) => setPriceSearch(e.target.value)}
                placeholder="Max rent (e.g. 5k-8k)"
                className="min-h-[40px] sm:min-h-0 pl-7 pr-8 py-2 sm:py-1.5 bg-slate-50 hover:bg-slate-100/80 focus:bg-white border border-slate-200 focus:border-blue-500 dark:bg-[#141D2F] dark:hover:bg-[#19243A] dark:focus:bg-[#19243A] dark:border-white/[0.08] dark:focus:border-[#10B981] rounded-xl text-xs font-semibold text-slate-800 dark:text-slate-100 placeholder-slate-400 outline-none w-full sm:w-56 transition-all shadow-2xs focus:ring-2 focus:ring-blue-500/20 dark:focus:ring-[#10B981]/25"
              />
              {priceSearch && (
                <button
                  type="button"
                  onClick={() => setPriceSearch('')}
                  className="absolute right-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-full cursor-pointer transition-colors"
                  title="Clear price filter"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {priceBoundaryMessage && (
              <span className="col-span-12 text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30 px-2.5 py-1.5 rounded-xl inline-flex items-center gap-1 shadow-2xs animate-fadeIn">
                <AlertCircle className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>{priceBoundaryMessage}</span>
              </span>
            )}
          </div>

        </div>

      </div>
    </div>
  );
}

export default memo(FilterBar);
