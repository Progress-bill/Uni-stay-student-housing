import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Briefcase,
  KeyRound,
  Lock,
  Eye,
  EyeOff,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Building2,
  PlusCircle,
  MapPin,
  Phone,
  Edit3
} from 'lucide-react';
import ModalPortal from './ModalPortal';
import CountryPhoneInput from './CountryPhoneInput';
import { useAuth } from '../context/AuthContext';

export default function AgentDashboardModal({
  isOpen,
  onClose,
  listings = [],
  onOpenAddModal,
  onRefreshListings,
  onEditRoom
}) {
  const { user, isAgent, updateSessionCredentials } = useAuth();
  const [activeTab, setActiveTab] = useState('credentials'); // 'credentials' | 'my_rooms'

  // Credentials form state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPhone, setNewPhone] = useState(user?.phone || '');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  useEffect(() => {
    if (user?.phone) {
      setNewPhone(user.phone);
    }
  }, [user?.phone]);

  useEffect(() => {
    if (!isOpen) {
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setErrorMsg('');
      setSuccessMsg('');
    }
  }, [isOpen]);

  const myRooms = useMemo(() => {
    if (!user?.id) return [];
    return listings.filter((room) => room.agentId === user.id);
  }, [listings, user?.id]);

  const myAvailableCount = useMemo(
    () => myRooms.filter((r) => !r.isBooked && (r.status || 'available') === 'available').length,
    [myRooms]
  );

  if (!isOpen || !isAgent) return null;

  const handleSubmitCredentials = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!currentPassword) {
      setErrorMsg('Please enter your current password to confirm changes.');
      return;
    }

    if (newPassword && newPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters long.');
      return;
    }

    if (newPassword && newPassword !== confirmPassword) {
      setErrorMsg('New password and confirmation do not match.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/agent/credentials', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword,
          newPhone: newPhone.trim(),
          newPassword: newPassword || undefined
        })
      });
      const data = await res.json();
      if (data.success && data.user) {
        updateSessionCredentials({
          user: data.user,
          token: data.token,
          expiresAt: data.expiresAt
        });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
        setSuccessMsg(
          data.message ||
            'Your phone number / password has been updated and Main Admin has been notified.'
        );
        if (onRefreshListings) onRefreshListings();
      } else {
        setErrorMsg(data.message || 'Could not update agent credentials.');
      }
    } catch (err) {
      console.error('Agent credential update error:', err);
      setErrorMsg('Could not connect to server. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalPortal isOpen={isOpen && isAgent} tier="base" onClose={onClose} closeOnEscape={!saving}>
      <div
        style={{ colorScheme: 'light' }}
        onClick={(e) => {
          e.stopPropagation();
          if (e.target === e.currentTarget && !saving) onClose();
        }}
        role="dialog"
        aria-modal="true"
        aria-label="House Agent Dashboard"
        className="fixed inset-0 overflow-y-auto overflow-x-hidden bg-slate-950/65 backdrop-blur-xs flex items-start sm:items-center justify-center p-2 sm:p-6 pt-[calc(0.5rem+env(safe-area-inset-top))] pb-[calc(0.5rem+env(safe-area-inset-bottom))]"
      >
        <div className="bg-white text-slate-900 rounded-2xl sm:rounded-3xl shadow-2xl w-full min-w-0 max-w-2xl my-auto overflow-hidden overflow-x-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 px-4 py-3.5 sm:px-6 sm:py-4 bg-gradient-to-r from-blue-700 via-sky-600 to-indigo-700 text-white min-w-0">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
              <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center shrink-0 shadow-sm">
                <Briefcase className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="text-sm sm:text-base font-extrabold text-white truncate">
                    Agent Workspace Dashboard
                  </h2>
                  <span className="px-2 py-0.5 rounded-full text-[9.5px] font-bold uppercase tracking-wider bg-white/20 text-white border border-white/25 whitespace-nowrap">
                    {user?.name || 'House Agent'}
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-sky-100 truncate mt-0.5">
                  Active Phone: <span className="font-mono font-bold text-white">{user?.phone || 'N/A'}</span>
                  {user?.area ? ` • ${user.area}` : ''}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Agent Dashboard"
              className="p-1.5 rounded-full text-sky-100 hover:text-white hover:bg-white/15 cursor-pointer transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick Stats Strip */}
          <div className="grid grid-cols-3 gap-2 p-3 sm:p-4 bg-slate-50 border-b border-slate-200 text-xs">
            <div className="p-2.5 bg-white rounded-xl border border-slate-200 min-w-0">
              <span className="text-[10.5px] text-slate-500 font-medium block truncate">My Rooms</span>
              <div className="text-base sm:text-lg font-black text-blue-600 mt-0.5">{myRooms.length}</div>
            </div>
            <div className="p-2.5 bg-white rounded-xl border border-slate-200 min-w-0">
              <span className="text-[10.5px] text-slate-500 font-medium block truncate">Available</span>
              <div className="text-base sm:text-lg font-black text-emerald-600 mt-0.5">{myAvailableCount}</div>
            </div>
            <div className="p-2.5 bg-white rounded-xl border border-slate-200 min-w-0">
              <span className="text-[10.5px] text-slate-500 font-medium block truncate">Booked</span>
              <div className="text-base sm:text-lg font-black text-slate-700 mt-0.5">
                {Math.max(0, myRooms.length - myAvailableCount)}
              </div>
            </div>
          </div>

          {/* Tab Pills */}
          <div className="flex flex-nowrap items-center gap-2 px-3 sm:px-6 py-2.5 border-b border-slate-200 bg-white overflow-x-auto scrollbar-none">
            <button
              type="button"
              onClick={() => setActiveTab('credentials')}
              className={`inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-bold px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border shrink-0 whitespace-nowrap transition-all cursor-pointer ${
                activeTab === 'credentials'
                  ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <KeyRound className="w-3.5 h-3.5 shrink-0" />
              <span>Change Number & Password</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('my_rooms')}
              className={`inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-bold px-3 py-1.5 sm:px-3.5 sm:py-2 rounded-xl border shrink-0 whitespace-nowrap transition-all cursor-pointer ${
                activeTab === 'my_rooms'
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <span>My Listings</span>
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none ${
                  activeTab === 'my_rooms'
                    ? 'bg-white/25 text-white'
                    : 'bg-slate-200/80 text-slate-700'
                }`}
              >
                {myRooms.length}
              </span>
            </button>
          </div>

          {/* Tab Body */}
          <div className="p-3.5 sm:p-6 max-h-[65dvh] overflow-y-auto overflow-x-hidden bg-white">
            {activeTab === 'credentials' && (
              <form onSubmit={handleSubmitCredentials} className="space-y-4">
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200/90 text-[11px] sm:text-xs text-amber-900 flex items-start gap-2.5 leading-snug">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-amber-950">Admin Security Notification</p>
                    <p className="mt-0.5 text-amber-800">
                      Changing your phone number or password will immediately close any other devices logged into your account and notify the Main Admin to review and delete previous account records.
                    </p>
                  </div>
                </div>

                {errorMsg && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {successMsg && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>{successMsg}</span>
                  </div>
                )}

                {/* Current Password */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Current Password <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                      <Lock className="w-4 h-4" />
                    </div>
                    <input
                      type={showCurrentPw ? 'text' : 'password'}
                      required
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      placeholder="Enter your current password"
                      className="w-full pl-10 pr-10 py-2.5 bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrentPw((prev) => !prev)}
                      aria-label={showCurrentPw ? 'Hide current password' : 'Show current password'}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* New Phone Number */}
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Agent Login Phone Number
                  </label>
                  <CountryPhoneInput
                    id="agent-new-phone"
                    value={newPhone}
                    onChange={setNewPhone}
                    placeholder="Enter new phone number"
                    required={false}
                    forceLight={true}
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Leave unchanged if you only want to change your password.
                  </p>
                </div>

                {/* New Password & Confirm */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      New Password
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                        <KeyRound className="w-4 h-4" />
                      </div>
                      <input
                        type={showNewPw ? 'text' : 'password'}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Min 6 characters (optional)"
                        className="w-full pl-10 pr-10 py-2.5 bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPw((prev) => !prev)}
                        aria-label={showNewPw ? 'Hide new password' : 'Show new password'}
                        className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Confirm New Password
                    </label>
                    <input
                      type={showNewPw ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter new password"
                      disabled={!newPassword}
                      className="w-full px-3.5 py-2.5 bg-slate-50 focus:bg-white border border-slate-200 rounded-xl text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 outline-none disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 disabled:opacity-50 text-white text-xs sm:text-sm font-bold shadow-md shadow-blue-600/25 transition-all cursor-pointer whitespace-nowrap"
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>{saving ? 'Updating...' : 'Save & Notify Admin'}</span>
                  </button>
                </div>
              </form>
            )}

            {activeTab === 'my_rooms' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-600 font-medium">
                    Rooms uploaded under your agent profile (<span className="font-mono font-bold text-slate-800">{user?.phone}</span>).
                  </p>
                  {onOpenAddModal && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAddModal();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-xs cursor-pointer whitespace-nowrap"
                    >
                      <PlusCircle className="w-3.5 h-3.5" />
                      <span>Add Room Tour</span>
                    </button>
                  )}
                </div>

                {myRooms.length === 0 ? (
                  <div className="text-center py-10 bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-500">
                    You have not uploaded any room tours yet.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden bg-white">
                    {myRooms.map((room) => {
                      const status = room.isBooked ? 'occupied' : (room.status || 'available');
                      return (
                        <div key={room.id} className="p-3 flex items-center justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <h4 className="text-xs font-bold text-slate-900 truncate">{room.title}</h4>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 mt-0.5">
                              <span className="font-extrabold text-blue-700">₹{Number(room.rentAmount).toLocaleString()}/mo</span>
                              {room.address && (
                                <span className="inline-flex items-center gap-0.5 truncate max-w-[200px]">
                                  <MapPin className="w-3 h-3 shrink-0" />
                                  <span className="truncate">{room.address}</span>
                                </span>
                              )}
                              <span className="inline-flex items-center gap-0.5 font-mono text-[10px]">
                                <Phone className="w-2.5 h-2.5 shrink-0" />
                                {room.agentPhone || user?.phone}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {onEditRoom && (
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onEditRoom(room);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-[10.5px] font-bold transition-colors cursor-pointer"
                                title="Edit room details & GPS pin"
                              >
                                <Edit3 className="w-3 h-3" />
                                <span>Edit</span>
                              </button>
                            )}
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${
                                status === 'available'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : status === 'reserved'
                                  ? 'bg-amber-100 text-amber-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {status === 'occupied' ? 'Booked' : status}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
