import React, { useState, memo } from 'react';
import { 
  MapPin, 
  Video, 
  Zap, 
  Wind, 
  Flame, 
  UserCheck, 
  UserX, 
  MessageCircle, 
  Trash2, 
  Tag, 
  Phone,
  ShieldCheck,
  Building2,
  Lock,
  AlertTriangle,
  Clock,
  Compass,
  Edit3
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

function RoomCard({ 
  room, 
  onWatchVideo, 
  onSelectMapPin, 
  onDeleteListing,
  onRequestDeleteListing,
  onUpdateStatus,
  onEditRoom,
  isSelected 
}) {
  const { user, isAdmin, isAgent } = useAuth();
  const isStaffCompact = isAdmin || isAgent;
  const [showAllStaffTags, setShowAllStaffTags] = useState(false);
  const currentStatus = room.isBooked ? 'occupied' : (room.status || 'available');
  const isAvailable = currentStatus === 'available';

  // Check if current user can manage this listing (Main Admin or owner Agent)
  const canManageListing = isAdmin || (isAgent && room.agentId === user?.id);

  // Build consolidated compact tag list for Agent/Admin views (capped at 3 by default)
  const staffTagItems = isStaffCompact
    ? [
        {
          key: 'landlord',
          label: room.landlordAtPG ? 'Landlord at PG' : 'No Landlord',
          icon: room.landlordAtPG ? 'landlord' : 'freedom',
          className: room.landlordAtPG
            ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/25'
            : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-[#10B981]/15 dark:text-emerald-300 dark:border-[#10B981]/30'
        },
        ...(room.electricityBackup
          ? [{
              key: 'backup',
              label: 'Power Backup',
              icon: 'backup',
              className: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-white/[0.06] dark:text-slate-200 dark:border-white/[0.08]'
            }]
          : []),
        ...(room.acRoom
          ? [{
              key: 'ac',
              label: 'AC Room',
              icon: 'ac',
              className: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/25'
            }]
          : []),
        ...(room.waterGeyser
          ? [{
              key: 'geyser',
              label: 'Geyser',
              icon: 'geyser',
              className: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/25'
            }]
          : []),
        ...(room.customCategories || []).map((cat, idx) => ({
          key: `cat-${idx}`,
          label: cat,
          icon: 'tag',
          className: 'bg-slate-100 text-slate-600 border-slate-200/70 dark:bg-white/[0.06] dark:text-slate-300 dark:border-white/[0.06]'
        }))
      ]
    : [];

  const MAX_STAFF_VISIBLE_TAGS = 3;
  const visibleStaffTags = showAllStaffTags
    ? staffTagItems
    : staffTagItems.slice(0, MAX_STAFF_VISIBLE_TAGS);
  const hiddenStaffTagsCount = Math.max(0, staffTagItems.length - MAX_STAFF_VISIBLE_TAGS);

  const formatPrice = (amt) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0
    }).format(amt);
  };

  // WhatsApp Inquiry URL -> Direct to Main Admin WhatsApp +91 9041543868
  const getWhatsAppUrl = () => {
    let msg = '';
    if (isAgent) {
      const agentIdentifier = user?.name ? `Agent ${user.name} (${user.phone})` : (user?.phone ? `Agent (${user.phone})` : 'an active House Agent');
      msg = `Hello Admin! I am ${agentIdentifier}. I have an inquiry regarding the status of room "${room.title}" (${currentStatus.toUpperCase()}) listed for ${formatPrice(room.rentAmount)}/mo. I have a client who wants this room — could you please confirm if it is currently vacant and available?`;
    } else {
      msg = `Hello Admin! I am a student interested in "${room.title}" (${currentStatus.toUpperCase()}) listed for ${formatPrice(room.rentAmount)}/mo (Electricity: ₹${room.electricityPerUnit}/unit). Could you please share visit details?`;
    }
    return `https://wa.me/919041543868?text=${encodeURIComponent(msg)}`;
  };

  // Direct WhatsApp to Landlord (Admin only)
  const getLandlordWhatsAppUrl = () => {
    if (!room.landlordPhone) return '#';
    const cleanDigits = room.landlordPhone.replace(/[^\d]/g, '');
    const text = encodeURIComponent(`Hello ${room.landlordName || 'Landlord'}, regarding your room listing "${room.title}" on Off-Campus:`);
    return `https://wa.me/${cleanDigits}?text=${text}`;
  };

  return (
    <div 
      className={`group w-full h-full bg-white dark:bg-[#141D2F] rounded-xl border transition-all duration-300 ease-out overflow-hidden flex flex-col focus-within:ring-2 focus-within:ring-blue-500/30 dark:focus-within:ring-[#10B981]/35 focus-within:-translate-y-0.5 ${
        isSelected 
          ? 'border-blue-600 ring-2 ring-blue-500/25 shadow-lg shadow-blue-900/10 dark:border-[#10B981] dark:ring-[#10B981]/30 dark:shadow-black/40' 
          : 'border-slate-200/90 dark:border-white/[0.08] shadow-xs hover:border-blue-300 dark:hover:border-[#10B981]/45 hover:shadow-lg hover:shadow-slate-900/8 dark:hover:shadow-black/45 hover:-translate-y-1'
      }`}
    >
      {/* Compact Media / Video Preview Header (Tighter height for Agent & Admin views only) */}
      <div
        className={`relative w-full bg-slate-900 overflow-hidden shrink-0 ${
          isStaffCompact ? 'h-24 sm:h-28' : 'h-36 sm:h-38'
        }`}
      >
        {room.images && room.images.length > 0 ? (
          <img
            src={room.images[0]}
            alt={room.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-slate-800 text-slate-400 text-xs">
            No Preview Image
          </div>
        )}

        {/* Video Tour Play Button (Proportionally scaled for Agent & Admin views) */}
        {room.videoUrl && (
          <button
            onClick={() => onWatchVideo(room)}
            className={`absolute inset-0 m-auto rounded-full bg-blue-600/90 hover:bg-blue-600 dark:bg-[#10B981]/95 dark:hover:bg-emerald-400 text-white dark:text-[#052E16] flex items-center justify-center shadow-md backdrop-blur-xs transition-transform hover:scale-110 active:scale-95 cursor-pointer z-10 ${
              isStaffCompact ? 'h-8 w-8' : 'h-10 w-10'
            }`}
            title="Watch Room Tour Video"
            aria-label="Watch Room Tour Video"
          >
            <Video className={isStaffCompact ? 'w-4 h-4 ml-0.5' : 'w-5 h-5 ml-0.5'} />
          </button>
        )}

        {/* Subtle Compact Top Overlay Badges */}
        <div className={`absolute flex items-center justify-between gap-1.5 pointer-events-none z-10 ${
          isStaffCompact ? 'top-1.5 left-1.5 right-1.5' : 'top-2 left-2 right-2'
        }`}>
          {/* Availability Status Badge */}
          <span className={`rounded-full font-extrabold uppercase tracking-wider backdrop-blur-md shadow-xs flex items-center gap-1 shrink-0 ${
            isStaffCompact ? 'px-1.5 py-0.5 text-[9px]' : 'px-2 py-0.5 text-[10px]'
          } ${
            isAvailable
              ? 'bg-emerald-600/90 text-white dark:bg-[#10B981] dark:text-[#052E16]'
              : currentStatus === 'reserved'
              ? 'bg-amber-600/90 text-white'
              : 'bg-rose-600/90 text-white'
          }`}>
            <span className={`h-1.5 w-1.5 rounded-full ${
              isAvailable ? 'bg-emerald-200 dark:bg-[#052E16] animate-pulse' : 'bg-white'
            }`} />
            {isAvailable ? 'Available' : currentStatus === 'reserved' ? 'Reserved' : 'Booked'}
          </span>
        </div>

        {/* Subtle Bottom Gradient */}
        <div className={`absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent pointer-events-none ${
          isStaffCompact ? 'h-8' : 'h-10'
        }`} />
      </div>

      {/* Compact Card Content */}
      <div className={`${isStaffCompact ? 'p-2.5' : 'p-3'} flex-1 flex flex-col justify-between`}>
        <div>
          {(isAdmin || isAgent) && !isAvailable && (
            <div className="mb-1.5 px-1.5 py-0.5 bg-rose-50 border border-rose-200 dark:bg-rose-500/15 dark:border-rose-400/30 rounded-md flex items-center gap-1 text-[9.5px] font-bold text-rose-800 dark:text-rose-300">
              <Lock className="w-2.5 h-2.5 text-rose-600 dark:text-rose-400 shrink-0" />
              <span className="truncate">{currentStatus === 'reserved' ? 'Reserved' : 'Booked'} • Hidden from public</span>
            </div>
          )}

          {room.hasPendingDeleteRequest && (
            <div className="mb-1.5 px-1.5 py-0.5 bg-amber-50 border border-amber-300 dark:bg-amber-500/15 dark:border-amber-400/30 rounded-md flex items-center gap-1 text-[9.5px] font-bold text-amber-900 dark:text-amber-300">
              <AlertTriangle className="w-3 h-3 text-amber-600 dark:text-amber-400 shrink-0" />
              <span className="truncate">Deletion Pending Admin Review</span>
            </div>
          )}

          {/* Rent & Electricity Header (Distinct & Scannable in Light & Dark Modes) */}
          <div className={`flex items-center justify-between gap-1.5 ${isStaffCompact ? 'mb-1' : 'mb-1.5'}`}>
            <div className="min-w-0">
              <div className="flex items-baseline gap-1">
                <span className={`${
                  isStaffCompact ? 'text-base sm:text-[17px]' : 'text-lg sm:text-xl'
                } font-black text-slate-900 dark:text-white tracking-tight leading-none`}>
                  {formatPrice(room.rentAmount)}
                </span>
                <span className={`${
                  isStaffCompact ? 'text-[10px]' : 'text-[11px]'
                } font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap`}>
                  {isStaffCompact ? '/mo' : '/ month'}
                </span>
              </div>
            </div>

            {/* Distinct Electricity Per Unit Badge */}
            <div className={`bg-amber-50 border border-amber-200/80 dark:bg-amber-500/12 dark:border-amber-400/30 rounded-lg text-right shrink-0 ${
              isStaffCompact ? 'px-1.5 py-0.5' : 'px-2 py-0.5'
            }`}>
              <div className={`${
                isStaffCompact ? 'text-[8px] leading-none' : 'text-[9px] leading-tight'
              } uppercase font-bold text-amber-700 dark:text-amber-300 tracking-wider flex items-center gap-0.5 justify-end`}>
                <Zap className="w-2.5 h-2.5 text-amber-500 fill-amber-500 dark:text-amber-400 dark:fill-amber-400 shrink-0" />
                {isStaffCompact ? 'Elec' : 'Electricity'}
              </div>
              <div className={`${
                isStaffCompact ? 'text-[10px]' : 'text-[11px]'
              } font-extrabold text-amber-900 dark:text-amber-200 leading-tight whitespace-nowrap`}>
                ₹{room.electricityPerUnit} <span className={`font-medium dark:text-amber-300/90 ${isStaffCompact ? 'text-[9px]' : 'text-[9.5px]'}`}>{isStaffCompact ? '/u' : '/ unit'}</span>
              </div>
            </div>
          </div>

          {/* Title */}
          <h3 className={`${
            isStaffCompact ? 'text-[13px] leading-tight' : 'text-sm leading-snug'
          } font-bold text-slate-900 dark:text-slate-50 line-clamp-1 group-hover:text-blue-600 dark:group-hover:text-[#10B981] transition-colors`}>
            {room.title}
          </h3>

          {/* Location / Privacy Logic */}
          {(isAdmin || isAgent) ? (
            <div className="mt-1 flex flex-col gap-0.5 text-[10px] text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-[#0B1120]/70 px-1.5 py-1 rounded-lg border border-slate-200/60 dark:border-white/[0.08]">
              <div className="flex items-center justify-between gap-1">
                <span className="truncate flex items-center gap-1 font-mono text-[10px] text-slate-700 dark:text-slate-200 min-w-0">
                  <MapPin className="w-2.5 h-2.5 text-blue-600 dark:text-[#10B981] shrink-0" />
                  <span className="truncate">{room.address || 'Student Hub Location'}</span>
                </span>
                <button
                  type="button"
                  onClick={() => onSelectMapPin(room)}
                  className="text-blue-600 hover:text-blue-700 dark:text-[#10B981] dark:hover:text-emerald-300 font-bold text-[9.5px] whitespace-nowrap cursor-pointer shrink-0"
                  title={canManageListing ? 'Open map & reconfigure GPS pin for this room' : 'Locate room on map'}
                >
                  Pin Map
                </button>
              </div>

              {Number.isFinite(Number(room.latitude)) && Number.isFinite(Number(room.longitude)) && (
                <div className="flex items-center justify-between pt-0.5 border-t border-slate-200/50 dark:border-white/[0.08] text-[9px] gap-1">
                  <span className="text-slate-400 font-mono truncate">
                    {Number(room.latitude).toFixed(5)}, {Number(room.longitude).toFixed(5)}
                  </span>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${Number(room.latitude)},${Number(room.longitude)}&travelmode=driving`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-emerald-600 hover:text-emerald-700 dark:text-[#10B981] dark:hover:text-emerald-300 font-bold hover:underline shrink-0 whitespace-nowrap"
                    title="Open Live Turn-by-Turn GPS Directions in Google Maps"
                  >
                    <Compass className="w-2.5 h-2.5" />
                    <span>Directions</span>
                  </a>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-300 font-medium">
              <Building2 className="w-3 h-3 text-emerald-600 dark:text-[#10B981] shrink-0" />
              <span className="truncate">Verified Student PG Room</span>
            </div>
          )}

          {/* Agent Info Line */}
          {room.agentName && (
            <div className={`mt-0.5 flex items-center gap-1 ${
              isStaffCompact ? 'text-[10px]' : 'text-[10.5px]'
            } text-slate-400 dark:text-slate-400 min-w-0`}>
              <ShieldCheck className="w-3 h-3 text-blue-500 dark:text-[#10B981] shrink-0" />
              <span className="truncate">
                Listed by: <strong className="text-slate-600 dark:text-slate-200">{room.agentName}</strong>
              </span>
            </div>
          )}

          {/* Description (1-line compact summary in Agent/Admin views; 2-line in Student view) */}
          <p className={`${
            isStaffCompact ? 'mt-1 text-[10.5px] line-clamp-1' : 'mt-1.5 text-[11px] line-clamp-2'
          } text-slate-600 dark:text-slate-300 leading-snug`}>
            {room.description}
          </p>

          {/* Amenity & Feature Chips: Capped Compact Row for Agent/Admin Views vs Full Wrap for Students */}
          {isStaffCompact ? (
            <div className="mt-1.5 flex flex-wrap items-center gap-1">
              {visibleStaffTags.map((item) => (
                <span
                  key={item.key}
                  className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9.5px] font-semibold border leading-tight whitespace-nowrap ${item.className}`}
                >
                  {item.icon === 'landlord' && <UserCheck className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400 shrink-0" />}
                  {item.icon === 'freedom' && <UserX className="w-2.5 h-2.5 text-emerald-600 dark:text-[#10B981] shrink-0" />}
                  {item.icon === 'backup' && <Zap className="w-2.5 h-2.5 text-amber-500 fill-amber-500 dark:text-amber-400 dark:fill-amber-400 shrink-0" />}
                  {item.icon === 'ac' && <Wind className="w-2.5 h-2.5 text-sky-600 dark:text-sky-400 shrink-0" />}
                  {item.icon === 'geyser' && <Flame className="w-2.5 h-2.5 text-rose-600 dark:text-rose-400 shrink-0" />}
                  {item.icon === 'tag' && <Tag className="w-2.5 h-2.5 text-slate-400 shrink-0" />}
                  <span>{item.label}</span>
                </span>
              ))}
              {hiddenStaffTagsCount > 0 && (
                <button
                  type="button"
                  onClick={() => setShowAllStaffTags((prev) => !prev)}
                  title={staffTagItems.slice(MAX_STAFF_VISIBLE_TAGS).map((t) => t.label).join(', ')}
                  className="inline-flex items-center px-1.5 py-0.5 rounded text-[9.5px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-200/80 dark:bg-white/[0.08] dark:hover:bg-white/[0.14] dark:text-slate-200 dark:border-white/[0.1] leading-tight cursor-pointer transition-colors whitespace-nowrap"
                >
                  {showAllStaffTags ? 'Less' : `+${hiddenStaffTagsCount}`}
                </button>
              )}
            </div>
          ) : (
            <>
              {/* Student Amenities Badges (All Preserved, Compact Wrap, High Contrast) */}
              <div className="mt-2 flex flex-wrap gap-1">
                <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border leading-tight ${
                  room.landlordAtPG
                    ? 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/25'
                    : 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-[#10B981]/15 dark:text-emerald-300 dark:border-[#10B981]/30'
                }`}>
                  {room.landlordAtPG ? (
                    <>
                      <UserCheck className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400 shrink-0" />
                      Landlord at PG
                    </>
                  ) : (
                    <>
                      <UserX className="w-2.5 h-2.5 text-emerald-600 dark:text-[#10B981] shrink-0" />
                      No Landlord (Freedom)
                    </>
                  )}
                </span>

                {room.electricityBackup && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 dark:bg-white/[0.06] dark:text-slate-200 dark:border-white/[0.08] leading-tight">
                    <Zap className="w-2.5 h-2.5 text-amber-500 fill-amber-500 dark:text-amber-400 dark:fill-amber-400 shrink-0" />
                    Power Backup
                  </span>
                )}

                {room.acRoom && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/25 leading-tight">
                    <Wind className="w-2.5 h-2.5 text-sky-600 dark:text-sky-400 shrink-0" />
                    AC Room
                  </span>
                )}

                {room.waterGeyser && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/25 leading-tight">
                    <Flame className="w-2.5 h-2.5 text-rose-600 dark:text-rose-400 shrink-0" />
                    Geyser
                  </span>
                )}
              </div>

              {/* Custom Category Tags (All Preserved, Compact Wrap) */}
              {room.customCategories && room.customCategories.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {room.customCategories.map((cat, idx) => (
                    <span
                      key={idx}
                      className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-300 dark:border dark:border-white/[0.06] leading-tight"
                    >
                      <Tag className="w-2.5 h-2.5 text-slate-400 dark:text-slate-400 shrink-0" />
                      {cat}
                    </span>
                  ))}
                </div>
              )}
            </>
          )}

          {/* MAIN ADMIN ONLY: Compact Private Landlord Contact Card */}
          {isAdmin && (
            <div className="mt-1.5 px-1.5 py-1 bg-amber-50/80 border border-amber-200/90 dark:bg-amber-500/10 dark:border-amber-400/25 rounded-lg space-y-0.5 text-[10px] text-amber-950 dark:text-amber-200">
              <div className="flex items-center justify-between gap-1">
                <span className="font-extrabold text-[9px] uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center gap-0.5 shrink-0">
                  <Lock className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400" /> Landlord
                </span>
                <span className="font-semibold text-slate-700 dark:text-slate-200 text-[10px] truncate">
                  {room.landlordName || 'Owner'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-1 pt-0.5 border-t border-amber-200/60 dark:border-amber-400/20">
                <span className="font-mono font-bold text-slate-900 dark:text-white text-[10px] truncate">
                  {room.landlordPhone || 'No phone set'}
                </span>
                {room.landlordPhone && (
                  <div className="flex items-center gap-1 shrink-0">
                    <a
                      href={`tel:${room.landlordPhone}`}
                      className="py-0.5 px-1.5 rounded bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 dark:bg-[#0B1120] dark:border-amber-400/30 dark:text-amber-200 dark:hover:bg-amber-500/20 text-[9.5px] font-bold flex items-center gap-0.5 whitespace-nowrap"
                      title="Call Landlord"
                    >
                      <Phone className="w-2.5 h-2.5" /> Call
                    </a>
                    <a
                      href={getLandlordWhatsAppUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-0.5 px-1.5 rounded bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-[#10B981] dark:hover:bg-emerald-400 dark:text-[#052E16] text-[9.5px] font-bold flex items-center gap-0.5 whitespace-nowrap"
                      title="WhatsApp Landlord"
                    >
                      <MessageCircle className="w-2.5 h-2.5" /> WA
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Main Admin / Owner Agent Status Control Strip */}
          {canManageListing && onUpdateStatus && (
            <div className="mt-1.5 px-1.5 py-1 bg-slate-50 border border-slate-200/80 dark:bg-[#0B1120]/70 dark:border-white/[0.08] rounded-lg flex items-center justify-between gap-1">
              <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                {isAdmin ? '👑 Status:' : '🏠 Status:'}
              </span>
              <select
                value={currentStatus}
                onChange={(e) => onUpdateStatus(room.id, e.target.value)}
                className={`text-[10px] font-bold rounded px-1.5 py-0.5 border outline-none cursor-pointer shrink-0 ${
                  currentStatus === 'available'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-[#10B981]/20 dark:text-emerald-300 dark:border-[#10B981]/40'
                    : currentStatus === 'occupied'
                    ? 'bg-rose-50 text-rose-800 border-rose-300 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-400/40'
                    : 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-400/40'
                }`}
              >
                <option value="available" className="bg-white text-slate-900">🟢 Available</option>
                <option value="occupied" className="bg-white text-slate-900">🔴 Booked</option>
                <option value="reserved" className="bg-white text-slate-900">🟡 Reserved</option>
              </select>
            </div>
          )}
        </div>

        {/* Compact Action Buttons Footer (Full touch height on mobile, crisp single-row layout) */}
        <div className={`${
          isStaffCompact ? 'mt-2 pt-2 gap-1.5 flex-nowrap' : 'mt-3 pt-2.5 gap-2 flex-nowrap'
        } border-t border-slate-100 dark:border-white/[0.08] flex items-center justify-between`}>
          {/* Watch Video Button */}
          {room.videoUrl && (
            <button
              onClick={() => onWatchVideo(room)}
              className={`${
                isStaffCompact
                  ? 'flex-1 min-w-0 min-h-[36px] sm:min-h-0 py-1.5 sm:py-1 px-2 text-[11px] sm:text-[10.5px]'
                  : 'flex-1 min-w-0 min-h-[40px] sm:min-h-0 py-2 sm:py-1.5 px-2.5 text-xs sm:text-[11px]'
              } inline-flex items-center justify-center gap-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 dark:bg-[#10B981]/15 dark:hover:bg-[#10B981]/25 dark:text-[#10B981] dark:border dark:border-[#10B981]/30 font-bold transition-all cursor-pointer whitespace-nowrap`}
              title="Watch Room Tour Video"
            >
              <Video className={isStaffCompact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
              <span>{isStaffCompact ? 'Tour' : 'Tour Video'}</span>
            </button>
          )}

          {/* WhatsApp Direct Connect to Admin (+91 9041543868) */}
          <a
            href={getWhatsAppUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className={`${
              isStaffCompact
                ? 'flex-1 min-w-0 min-h-[36px] sm:min-h-0 py-1.5 sm:py-1 px-2 text-[11px] sm:text-[10.5px]'
                : 'flex-1 min-w-0 min-h-[40px] sm:min-h-0 py-2 sm:py-1.5 px-2.5 text-xs sm:text-[11px]'
            } inline-flex items-center justify-center gap-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white dark:bg-[#10B981] dark:hover:bg-emerald-400 dark:text-[#052E16] font-bold shadow-xs shadow-emerald-600/20 dark:shadow-emerald-950/40 transition-all cursor-pointer whitespace-nowrap`}
            title={isAgent ? "Inquire room status with Admin for your client" : "WhatsApp Admin (+91 9041543868)"}
          >
            <MessageCircle className={isStaffCompact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} />
            <span>{isAgent ? 'Inquire' : isAdmin ? 'WhatsApp' : 'WhatsApp Agent'}</span>
          </a>

          {/* Edit Listing Details Action */}
          {canManageListing && onEditRoom && (
            <button
              onClick={() => onEditRoom(room)}
              className={`${
                isStaffCompact ? 'h-7 w-7' : 'h-8 w-8'
              } flex items-center justify-center rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:text-[#10B981] dark:hover:bg-[#10B981]/15 transition-colors cursor-pointer shrink-0`}
              title="Edit Room Details & Labeling"
              aria-label="Edit Room Details"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Delete Listing Action */}
          {isAdmin && (
            <button
              onClick={() => onDeleteListing(room.id)}
              className={`${
                isStaffCompact ? 'h-7 w-7' : 'h-8 w-8'
              } flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:text-rose-400 dark:hover:bg-rose-500/15 transition-colors cursor-pointer shrink-0`}
              title="Delete Listing (Admin Direct Delete)"
              aria-label="Delete Listing"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          {!isAdmin && isAgent && room.agentId === user?.id && (
            room.hasPendingDeleteRequest ? (
              <span 
                className="h-7 px-1.5 text-[9.5px] font-bold text-amber-800 bg-amber-50 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30 rounded-lg flex items-center gap-0.5 shrink-0"
                title="Deletion request submitted and awaiting Main Admin approval"
              >
                <Clock className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400 shrink-0" />
                <span>Pending</span>
              </span>
            ) : (
              <button
                onClick={() => onRequestDeleteListing && onRequestDeleteListing(room)}
                className="h-7 w-7 rounded-lg text-slate-400 hover:text-amber-700 hover:bg-amber-50 dark:hover:text-amber-300 dark:hover:bg-amber-500/15 transition-colors cursor-pointer flex items-center justify-center shrink-0"
                title="Request Listing Deletion (Requires Main Admin Approval)"
                aria-label="Request Listing Deletion"
              >
                <Trash2 className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
}

export default memo(RoomCard);
