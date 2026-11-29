import React from 'react';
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

export default function RoomCard({ 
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
  const currentStatus = room.isBooked ? 'occupied' : (room.status || 'available');
  const isAvailable = currentStatus === 'available';

  // Check if current user can manage this listing (Main Admin or owner Agent)
  const canManageListing = isAdmin || (isAgent && room.agentId === user?.id);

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
      className={`group w-full h-full bg-white rounded-xl border transition-all duration-300 overflow-hidden flex flex-col ${
        isSelected 
          ? 'border-blue-600 ring-2 ring-blue-500/20 shadow-lg' 
          : 'border-slate-200/90 hover:border-blue-300 hover:shadow-md hover:-translate-y-0.5'
      }`}
    >
      {/* Compact Media / Video Preview Header */}
      <div className="relative h-36 sm:h-38 w-full bg-slate-900 overflow-hidden shrink-0">
        {room.images && room.images.length > 0 ? (
          <img
            src={room.images[0]}
            alt={room.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-slate-800 text-slate-400 text-xs">
            No Preview Image
          </div>
        )}

        {/* Video Tour Play Button */}
        {room.videoUrl && (
          <button
            onClick={() => onWatchVideo(room)}
            className="absolute inset-0 m-auto h-10 w-10 rounded-full bg-blue-600/90 hover:bg-blue-600 text-white flex items-center justify-center shadow-md backdrop-blur-xs transition-transform hover:scale-110 active:scale-95 cursor-pointer z-10"
            title="Watch Room Tour Video"
            aria-label="Watch Room Tour Video"
          >
            <Video className="w-5 h-5 ml-0.5" />
          </button>
        )}

        {/* Subtle Compact Top Overlay Badges */}
        <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-1.5 pointer-events-none z-10">
          {/* Availability Status Badge */}
          <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider backdrop-blur-md shadow-xs flex items-center gap-1 shrink-0 ${
            isAvailable
              ? 'bg-emerald-600/90 text-white'
              : currentStatus === 'reserved'
              ? 'bg-amber-600/90 text-white'
              : 'bg-rose-600/90 text-white'
          }`}>
            <span className={`h-1.5 w-1.5 rounded-full ${
              isAvailable ? 'bg-emerald-200 animate-pulse' : 'bg-white'
            }`} />
            {isAvailable ? 'Available' : currentStatus === 'reserved' ? 'Reserved' : 'Booked'}
          </span>

          {room.videoUrl && (
            <span className="bg-black/55 backdrop-blur-md text-white px-2 py-0.5 rounded-full text-[10px] font-semibold flex items-center gap-1 truncate max-w-[140px]">
              <Video className="w-3 h-3 text-red-400 shrink-0" />
              <span className="truncate">{room.videoTree ? '🌳 3-Part Tour Tree' : 'Video Tour'}</span>
            </span>
          )}
        </div>

        {/* Subtle Bottom Gradient */}
        <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/55 to-transparent pointer-events-none" />
      </div>

      {/* Compact Card Content */}
      <div className="p-3 flex-1 flex flex-col justify-between">
        <div>
          {(isAdmin || isAgent) && !isAvailable && (
            <div className="mb-2 px-2 py-1 bg-rose-50 border border-rose-200 rounded-lg flex items-center gap-1 text-[10px] font-bold text-rose-800">
              <Lock className="w-3 h-3 text-rose-600 shrink-0" />
              <span className="truncate">{currentStatus === 'reserved' ? 'Reserved' : 'Booked'} • Hidden from public</span>
            </div>
          )}

          {room.hasPendingDeleteRequest && (
            <div className="mb-2 px-2 py-1 bg-amber-50 border border-amber-300 rounded-lg flex items-center gap-1 text-[10px] font-bold text-amber-900">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span className="truncate">Deletion Pending Admin Review</span>
            </div>
          )}

          {/* Rent & Electricity Header (Distinct & Scannable) */}
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <div className="min-w-0">
              <div className="flex items-baseline gap-1">
                <span className="text-lg sm:text-xl font-black text-slate-900 tracking-tight leading-none">
                  {formatPrice(room.rentAmount)}
                </span>
                <span className="text-[11px] font-semibold text-slate-500 whitespace-nowrap">/ month</span>
              </div>
            </div>

            {/* Distinct Electricity Per Unit Badge */}
            <div className="bg-amber-50 border border-amber-200/80 rounded-lg px-2 py-0.5 text-right shrink-0">
              <div className="text-[9px] uppercase font-bold text-amber-700 tracking-wider flex items-center gap-0.5 justify-end leading-tight">
                <Zap className="w-2.5 h-2.5 text-amber-500 fill-amber-500 shrink-0" />
                Electricity
              </div>
              <div className="text-[11px] font-extrabold text-amber-900 leading-tight whitespace-nowrap">
                ₹{room.electricityPerUnit} <span className="font-medium text-[9.5px]">/ unit</span>
              </div>
            </div>
          </div>

          {/* Title */}
          <h3 className="text-sm font-bold text-slate-900 leading-snug line-clamp-1 group-hover:text-blue-600 transition-colors">
            {room.title}
          </h3>

          {/* Location / Privacy Logic */}
          {(isAdmin || isAgent) ? (
            <div className="mt-1 flex flex-col gap-1 text-[11px] text-slate-500 bg-slate-50 p-1.5 rounded-lg border border-slate-200/60">
              <div className="flex items-center justify-between gap-1.5">
                <span className="truncate flex items-center gap-1 font-mono text-[10.5px] text-slate-700 min-w-0">
                  <MapPin className="w-3 h-3 text-blue-600 shrink-0" />
                  <span className="truncate">{room.address || 'Student Hub Location'}</span>
                </span>
                <button
                  onClick={() => onSelectMapPin(room)}
                  className="text-blue-600 hover:text-blue-700 font-bold text-[10px] whitespace-nowrap cursor-pointer shrink-0"
                >
                  Pin on Map
                </button>
              </div>

              {room.latitude && room.longitude && (
                <div className="flex items-center justify-between pt-1 border-t border-slate-200/50 text-[9.5px] gap-1">
                  <span className="text-slate-400 font-mono truncate">
                    GPS: {Number(room.latitude).toFixed(4)}, {Number(room.longitude).toFixed(4)}
                  </span>
                  <a
                    href={`https://www.google.com/maps/dir/?api=1&destination=${room.latitude},${room.longitude}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-0.5 text-emerald-600 hover:text-emerald-700 font-bold hover:underline shrink-0"
                    title="Open Live Turn-by-Turn GPS Directions in Google Maps"
                  >
                    <Compass className="w-2.5 h-2.5" />
                    <span>Directions</span>
                  </a>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500 font-medium">
              <Building2 className="w-3 h-3 text-emerald-600 shrink-0" />
              <span className="truncate">Verified Student PG Room</span>
            </div>
          )}

          {/* Agent Info Line */}
          {room.agentName && (
            <div className="mt-0.5 flex items-center gap-1 text-[10.5px] text-slate-400 min-w-0">
              <ShieldCheck className="w-3 h-3 text-blue-500 shrink-0" />
              <span className="truncate">
                Listed by: <strong className="text-slate-600">{room.agentName}</strong>
              </span>
            </div>
          )}

          {/* Description */}
          <p className="mt-1.5 text-[11px] text-slate-600 line-clamp-2 leading-snug">
            {room.description}
          </p>

          {/* Student Amenities Badges (All Preserved, Compact Wrap) */}
          <div className="mt-2 flex flex-wrap gap-1">
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border leading-tight ${
              room.landlordAtPG
                ? 'bg-amber-50 text-amber-800 border-amber-200'
                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}>
              {room.landlordAtPG ? (
                <>
                  <UserCheck className="w-2.5 h-2.5 text-amber-600 shrink-0" />
                  Landlord at PG
                </>
              ) : (
                <>
                  <UserX className="w-2.5 h-2.5 text-emerald-600 shrink-0" />
                  No Landlord (Freedom)
                </>
              )}
            </span>

            {room.electricityBackup && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 leading-tight">
                <Zap className="w-2.5 h-2.5 text-amber-500 fill-amber-500 shrink-0" />
                Power Backup
              </span>
            )}

            {room.acRoom && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-sky-50 text-sky-700 border border-sky-200 leading-tight">
                <Wind className="w-2.5 h-2.5 text-sky-600 shrink-0" />
                AC Room
              </span>
            )}

            {room.waterGeyser && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 leading-tight">
                <Flame className="w-2.5 h-2.5 text-rose-600 shrink-0" />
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
                  className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600 leading-tight"
                >
                  <Tag className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                  {cat}
                </span>
              ))}
            </div>
          )}

          {/* MAIN ADMIN ONLY: Private Landlord Contact Card */}
          {isAdmin && (
            <div className="mt-2 p-2 bg-amber-50/80 border border-amber-200/90 rounded-lg space-y-1 text-[11px] text-amber-950">
              <div className="flex items-center justify-between gap-1">
                <span className="font-extrabold text-[9.5px] uppercase tracking-wider text-amber-800 flex items-center gap-1 shrink-0">
                  <Lock className="w-2.5 h-2.5 text-amber-600" /> Landlord:
                </span>
                <span className="font-semibold text-slate-700 text-[10.5px] truncate">
                  {room.landlordName || 'Owner'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-amber-200/60">
                <span className="font-mono font-bold text-slate-900 text-[11px] truncate">
                  {room.landlordPhone || 'No phone set'}
                </span>
                {room.landlordPhone && (
                  <div className="flex items-center gap-1 shrink-0">
                    <a
                      href={`tel:${room.landlordPhone}`}
                      className="py-0.5 px-1.5 rounded-md bg-white border border-amber-300 hover:bg-amber-100 text-amber-900 text-[10px] font-bold flex items-center gap-0.5"
                      title="Call Landlord"
                    >
                      <Phone className="w-2.5 h-2.5" /> Call
                    </a>
                    <a
                      href={getLandlordWhatsAppUrl()}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="py-0.5 px-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold flex items-center gap-0.5"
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
            <div className="mt-2 px-2 py-1.5 bg-slate-50 border border-slate-200/80 rounded-lg flex items-center justify-between gap-1.5">
              <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-500 truncate">
                {isAdmin ? '👑 Admin Status:' : '🏠 Agent Status:'}
              </span>
              <select
                value={currentStatus}
                onChange={(e) => onUpdateStatus(room.id, e.target.value)}
                className={`text-[10.5px] font-bold rounded-md px-1.5 py-0.5 border outline-none cursor-pointer shrink-0 ${
                  currentStatus === 'available'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                    : currentStatus === 'occupied'
                    ? 'bg-rose-50 text-rose-800 border-rose-300'
                    : 'bg-amber-50 text-amber-800 border-amber-300'
                }`}
              >
                <option value="available">🟢 Available</option>
                <option value="occupied">🔴 Booked</option>
                <option value="reserved">🟡 Reserved</option>
              </select>
            </div>
          )}
        </div>

        {/* Compact Action Buttons Footer */}
        <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-1.5">
          {/* Watch Video Button */}
          {room.videoUrl && (
            <button
              onClick={() => onWatchVideo(room)}
              className="flex-1 min-w-[96px] inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap"
            >
              <Video className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{room.videoTree ? '🌳 3-Part Tour' : 'Tour Video'}</span>
            </button>
          )}

          {/* WhatsApp Direct Connect to Admin (+91 9041543868) */}
          <a
            href={getWhatsAppUrl()}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-w-[100px] inline-flex items-center justify-center gap-1 py-1.5 px-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold shadow-xs shadow-emerald-600/20 transition-all cursor-pointer whitespace-nowrap"
            title={isAgent ? "Inquire room status with Admin for your client" : "WhatsApp Admin (+91 9041543868)"}
          >
            <MessageCircle className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{isAgent ? 'Inquire Client' : 'WhatsApp Agent'}</span>
          </a>

          {/* Edit Listing Details Action */}
          {canManageListing && onEditRoom && (
            <button
              onClick={() => onEditRoom(room)}
              className="h-8 w-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer shrink-0"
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
              className="h-8 w-8 flex items-center justify-center rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer shrink-0"
              title="Delete Listing (Admin Direct Delete)"
              aria-label="Delete Listing"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          {!isAdmin && isAgent && room.agentId === user?.id && (
            room.hasPendingDeleteRequest ? (
              <span 
                className="h-8 px-2 text-[10px] font-bold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg flex items-center gap-1 shrink-0"
                title="Deletion request submitted and awaiting Main Admin approval"
              >
                <Clock className="w-3 h-3 text-amber-600 shrink-0" />
                <span>Pending</span>
              </span>
            ) : (
              <button
                onClick={() => onRequestDeleteListing && onRequestDeleteListing(room)}
                className="h-8 px-2 rounded-lg text-slate-400 hover:text-amber-700 hover:bg-amber-50 transition-colors cursor-pointer flex items-center justify-center gap-1 shrink-0"
                title="Request Listing Deletion (Requires Main Admin Approval)"
                aria-label="Request Listing Deletion"
              >
                <Trash2 className="w-3.5 h-3.5 text-amber-600" />
                <span className="text-[10px] text-amber-800 font-bold hidden sm:inline">Req Del</span>
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
}
