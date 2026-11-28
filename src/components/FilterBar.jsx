import React from 'react';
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

export default function FilterBar({
  selectedBudget,
  setSelectedBudget,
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
  const budgetTiers = [
    { id: 'all', label: 'All Budgets', sub: 'Show all' },
    { id: 'standard', label: 'Standard PG', sub: '≤ ₹8k' },
    { id: 'premium', label: 'Comfort / AC', sub: '> ₹8k' }
  ];

  const handleCheckboxChange = (key) => {
    setFilters(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  return (
    <div className="bg-white border-b border-slate-200/80 shadow-xs">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3 space-y-2.5">
        
        {/* Row 1: Budget Grouping Tiers & Availability Filter (Cleanly separated on mobile) */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
          
          {/* Budget Pills Row */}
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto py-0.5 scrollbar-none max-w-full">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mr-0.5 flex items-center gap-0.5 shrink-0">
              <IndianRupee className="w-3 h-3" /> Budget:
            </span>
            {budgetTiers.map((tier) => {
              const isActive = selectedBudget === tier.id;
              return (
                <button
                  key={tier.id}
                  onClick={() => setSelectedBudget(tier.id)}
                  className={`px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/30 ring-2 ring-blue-600/20'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                  }`}
                >
                  {tier.label} <span className="opacity-75 font-normal text-[10px] sm:text-[11px]">({tier.sub})</span>
                </button>
              );
            })}
          </div>

          {/* Availability Status Filter Switcher (Exclusive to Signed-In Agents & Admins) */}
          {canManageStatusFilter && (
            <div className="grid grid-cols-3 md:flex items-center gap-1 bg-slate-100 p-1 rounded-xl w-full md:w-auto">
              <button
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer text-center truncate ${
                  statusFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 hover:text-slate-900'
                }`}
              >
                All Rooms
              </button>
              <button
                onClick={() => setStatusFilter('available')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 truncate ${
                  statusFilter === 'available'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-emerald-700 hover:bg-emerald-50'
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current shrink-0" />
                <span className="truncate">Available</span>
              </button>
              <button
                onClick={() => setStatusFilter('occupied')}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 truncate ${
                  statusFilter === 'occupied'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'text-rose-700 hover:bg-rose-50'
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
              className="inline-flex items-center justify-center gap-1 text-xs font-medium text-red-600 hover:text-red-700 bg-red-50 hover:bg-red-100 px-3 py-1.5 rounded-full transition-colors cursor-pointer md:ml-auto w-full sm:w-auto"
            >
              <RotateCcw className="w-3 h-3 shrink-0" />
              <span>Reset Filters ({activeFilterCount})</span>
            </button>
          )}

        </div>

        {/* Row 2: Organized 2x2 Amenity Pills Container (Mobile) + Price Sort/Search Row */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
          
          {/* Amenity Filter Pills Container (2x2 Grid on Mobile < 768px, Flex Row on Desktop) */}
          <div className="grid grid-cols-2 gap-2 p-2 bg-slate-50/80 border border-slate-200/70 rounded-xl w-full md:w-auto md:flex md:flex-wrap md:items-center md:p-0 md:bg-transparent md:border-0">
            
            {/* 1. No Landlord at PG */}
            <button
              onClick={() => {
                setFilters(prev => ({
                  ...prev,
                  noLandlordOnly: !prev.noLandlordOnly
                }));
              }}
              className={`inline-flex items-center justify-start gap-1.5 px-2.5 py-1.5 rounded-lg md:rounded-xl text-xs font-semibold border transition-all cursor-pointer min-w-0 ${
                filters.noLandlordOnly
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-300 ring-2 ring-emerald-500/20 shadow-xs'
                  : 'bg-white md:bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-white'
              }`}
            >
              <UserX className={`w-3.5 h-3.5 shrink-0 ${filters.noLandlordOnly ? 'text-emerald-600' : 'text-slate-500'}`} />
              <span className="truncate">No Landlord at PG</span>
              {filters.noLandlordOnly && <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0 ml-auto md:ml-0.5" />}
            </button>

            {/* 2. Power Backup */}
            <button
              onClick={() => handleCheckboxChange('electricityBackup')}
              className={`inline-flex items-center justify-start gap-1.5 px-2.5 py-1.5 rounded-lg md:rounded-xl text-xs font-semibold border transition-all cursor-pointer min-w-0 ${
                filters.electricityBackup
                  ? 'bg-amber-50 text-amber-800 border-amber-300 ring-2 ring-amber-500/20 shadow-xs'
                  : 'bg-white md:bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-white'
              }`}
            >
              <Zap className={`w-3.5 h-3.5 shrink-0 ${filters.electricityBackup ? 'text-amber-500 fill-amber-500' : 'text-slate-500'}`} />
              <span className="truncate">Power Backup</span>
              {filters.electricityBackup && <CheckCircle2 className="w-3 h-3 text-amber-600 shrink-0 ml-auto md:ml-0.5" />}
            </button>

            {/* 3. AC Room */}
            <button
              onClick={() => handleCheckboxChange('acRoom')}
              className={`inline-flex items-center justify-start gap-1.5 px-2.5 py-1.5 rounded-lg md:rounded-xl text-xs font-semibold border transition-all cursor-pointer min-w-0 ${
                filters.acRoom
                  ? 'bg-sky-50 text-sky-800 border-sky-300 ring-2 ring-sky-500/20 shadow-xs'
                  : 'bg-white md:bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-white'
              }`}
            >
              <Wind className={`w-3.5 h-3.5 shrink-0 ${filters.acRoom ? 'text-sky-600' : 'text-slate-500'}`} />
              <span className="truncate">AC Room</span>
              {filters.acRoom && <CheckCircle2 className="w-3 h-3 text-sky-600 shrink-0 ml-auto md:ml-0.5" />}
            </button>

            {/* 4. Water Geyser */}
            <button
              onClick={() => handleCheckboxChange('waterGeyser')}
              className={`inline-flex items-center justify-start gap-1.5 px-2.5 py-1.5 rounded-lg md:rounded-xl text-xs font-semibold border transition-all cursor-pointer min-w-0 ${
                filters.waterGeyser
                  ? 'bg-rose-50 text-rose-800 border-rose-300 ring-2 ring-rose-500/20 shadow-xs'
                  : 'bg-white md:bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-white'
              }`}
            >
              <Flame className={`w-3.5 h-3.5 shrink-0 ${filters.waterGeyser ? 'text-rose-600' : 'text-slate-500'}`} />
              <span className="truncate">Water Geyser</span>
              {filters.waterGeyser && <CheckCircle2 className="w-3 h-3 text-rose-600 shrink-0 ml-auto md:ml-0.5" />}
            </button>

          </div>

          {/* Price Sort & Price Range Search Row (Cleanly separated on mobile) */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-2 md:ml-auto w-full md:w-auto">
            {/* Price Sort Order Toggle */}
            <button
              type="button"
              onClick={() => setSortBy(prev => prev === 'price-asc' ? 'price-desc' : 'price-asc')}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border flex items-center justify-center gap-1.5 transition-all cursor-pointer whitespace-nowrap shadow-2xs ${
                sortBy === 'price-asc'
                  ? 'bg-blue-50 border-blue-300 text-blue-700 ring-2 ring-blue-500/20'
                  : sortBy === 'price-desc'
                  ? 'bg-purple-50 border-purple-300 text-purple-700 ring-2 ring-purple-500/20'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
              title="Arrange rooms by price"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-blue-600 shrink-0" />
              <span>{sortBy === 'price-asc' ? 'Price: Low → High' : sortBy === 'price-desc' ? 'Price: High → Low' : 'Sort by Price'}</span>
            </button>

            <div className="relative flex items-center w-full sm:w-auto">
              <span className="absolute left-2.5 text-slate-400 font-bold text-xs pointer-events-none flex items-center">
                <IndianRupee className="w-3.5 h-3.5 text-slate-400" />
              </span>
              <input
                type="text"
                value={priceSearch}
                onChange={(e) => setPriceSearch(e.target.value)}
                placeholder="Search price (e.g. 7000 or 5k-8k)"
                className="pl-7 pr-8 py-1.5 bg-slate-50 hover:bg-slate-100/80 focus:bg-white border border-slate-200 focus:border-blue-500 rounded-xl text-xs font-semibold text-slate-800 placeholder-slate-400 outline-none w-full sm:w-56 transition-all shadow-2xs focus:ring-2 focus:ring-blue-500/20"
              />
              {priceSearch && (
                <button
                  type="button"
                  onClick={() => setPriceSearch('')}
                  className="absolute right-1.5 text-slate-400 hover:text-slate-600 p-1 rounded-full cursor-pointer transition-colors"
                  title="Clear price filter"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {priceBoundaryMessage && (
              <span className="text-[11px] font-bold text-amber-800 bg-amber-50 px-2.5 py-1.5 rounded-xl border border-amber-200 inline-flex items-center gap-1 shadow-2xs animate-fadeIn">
                <AlertCircle className="w-3 h-3 text-amber-600 shrink-0" />
                <span>{priceBoundaryMessage}</span>
              </span>
            )}
          </div>

        </div>

      </div>
    </div>
  );
}
