import React, { useState, useEffect, useCallback } from 'react';
import { X, Lock, ShieldAlert, KeyRound, Eye, EyeOff, Clock, MessageCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import CountryPhoneInput from './CountryPhoneInput';
import ModalPortal from './ModalPortal';

export default function AuthModal({ isOpen, onClose, onOpenBecomeAgent }) {
  const { login, sessionExpiredNotice, clearSessionExpiredNotice } = useAuth();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [pendingApproval, setPendingApproval] = useState(false);
  const [suspensionInfo, setSuspensionInfo] = useState(null);

  const handleDismiss = useCallback(() => {
    setError('');
    setPendingApproval(false);
    setSuspensionInfo(null);
    clearSessionExpiredNotice();
    onClose();
  }, [clearSessionExpiredNotice, onClose]);

  // Reset transient form errors whenever modal opens
  useEffect(() => {
    if (isOpen) {
      setError('');
      setPendingApproval(false);
      setSuspensionInfo(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!phone.trim() || !password) {
      setError('Please enter your phone number and password.');
      return;
    }

    setLoading(true);
    setError('');
    setPendingApproval(false);
    setSuspensionInfo(null);

    const res = await login(phone, password);
    setLoading(false);

    if (res.success) {
      setPassword('');
      clearSessionExpiredNotice();
      onClose();
    } else {
      if (res.status === 'suspended') {
        setSuspensionInfo({
          until: res.suspendedUntil,
          reason: res.reason,
          message: res.message
        });
      } else if (res.status === 'pending_approval' || res.message?.includes('Waiting for Admin approval')) {
        setPendingApproval(true);
      } else {
        setError(res.message);
      }
    }
  };

  return (
    <ModalPortal isOpen={isOpen} tier="auth" onClose={handleDismiss}>
      <div
        onClick={(e) => {
          e.stopPropagation();
          if (e.target === e.currentTarget) handleDismiss();
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        className="fixed inset-0 overflow-y-auto bg-slate-950/60 dark:bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 pt-[calc(1rem+env(safe-area-inset-top))] pb-[calc(1rem+env(safe-area-inset-bottom))]"
      >
      <div className="bg-white dark:bg-[#141D2F] rounded-3xl shadow-2xl dark:shadow-black/60 w-full max-w-md overflow-hidden border border-slate-200 dark:border-white/[0.08] animate-in fade-in zoom-in-95 duration-200">
        
        {/* Header */}
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 sm:py-5 border-b border-slate-100 dark:border-white/[0.08] bg-slate-50/70 dark:bg-[#0B1120]/70">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="h-9 w-9 rounded-xl bg-blue-600 dark:bg-[#10B981] flex items-center justify-center text-white dark:text-[#052E16] shadow-sm shadow-blue-500/30 dark:shadow-emerald-950/40 shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 id="auth-modal-title" className="text-base font-bold text-slate-900 dark:text-slate-50 truncate">
                Sign In to Off-Campus
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Main Admin & House Agent Access
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Close Sign In"
            className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 dark:hover:text-slate-100 dark:hover:bg-white/[0.08] cursor-pointer transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4">

          {/* Non-Intrusive Session Expired Notice */}
          {sessionExpiredNotice && !error && !suspensionInfo && !pendingApproval && (
            <div
              role="status"
              className="p-3 bg-amber-50 dark:bg-amber-500/12 border border-amber-200 dark:border-amber-400/30 rounded-xl flex items-start gap-2.5 text-xs text-amber-900 dark:text-amber-200 animate-in fade-in duration-200"
            >
              <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="font-bold leading-snug">
                  {sessionExpiredNotice.message || 'Your session expired. Sign in again to continue.'}
                </p>
                <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80 mt-0.5">
                  You can dismiss this dialog to keep browsing rooms in the public view.
                </p>
              </div>
            </div>
          )}

          {suspensionInfo ? (
            <div className="p-4 bg-red-50 dark:bg-rose-950/40 border-2 border-red-300 dark:border-rose-500/40 rounded-2xl space-y-3 animate-in fade-in duration-200">
              <div className="flex items-start gap-2.5 text-red-900 dark:text-rose-200">
                <ShieldAlert className="w-5 h-5 text-red-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <div className="w-full">
                  <div className="font-extrabold text-xs tracking-tight">
                    Agent Account Suspended
                  </div>
                  <p className="text-[11px] text-red-800 dark:text-rose-200/90 mt-1 leading-relaxed">
                    Your account has been temporarily suspended until{' '}
                    <strong>{new Date(suspensionInfo.until).toLocaleString()}</strong> for wrong-doing.
                  </p>
                  {suspensionInfo.reason && (
                    <div className="mt-2 p-2.5 bg-white/90 dark:bg-[#0B1120]/80 rounded-xl border border-red-200 dark:border-rose-500/30 text-[11px] font-mono text-red-900 dark:text-rose-200 leading-snug">
                      <strong>Reason:</strong> {suspensionInfo.reason}
                    </div>
                  )}
                </div>
              </div>
              <a
                href={`https://wa.me/919041543868?text=${encodeURIComponent(
                  `Hello Admin, my agent account (${phone}) has been suspended. I would like to resolve this issue and discuss my status.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 w-full py-2 px-3 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Appeal with Main Admin (+91 9041543868)</span>
              </a>
            </div>
          ) : pendingApproval ? (
            <div className="p-4 bg-amber-50 dark:bg-amber-950/35 border-2 border-amber-300 dark:border-amber-400/35 rounded-2xl space-y-3 animate-in fade-in duration-200">
              <div className="flex items-start gap-2.5 text-amber-900 dark:text-amber-200">
                <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5 animate-pulse" />
                <div>
                  <div className="font-extrabold text-xs tracking-tight">
                    Waiting for Admin approval maximum time 2hrs
                  </div>
                  <p className="text-[11px] text-amber-800 dark:text-amber-200/85 mt-1 leading-relaxed">
                    Your credentials are under review by the Main Admin. Once approved, you can sign in here to manage your listings.
                  </p>
                </div>
              </div>
              <a
                href={`https://wa.me/919041543868?text=${encodeURIComponent(
                  `Hello Admin! I have submitted my application to become a House Agent on Off-Campus (Phone: ${phone}). Please review and approve my account credentials.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-700 dark:bg-[#10B981] dark:hover:bg-emerald-400 dark:text-[#052E16] text-white rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp Admin to Fast-Track (+91 9041543868)</span>
              </a>
            </div>
          ) : error && (
            <div className="p-3 bg-red-50 dark:bg-rose-950/40 border border-red-200 dark:border-rose-500/35 rounded-xl flex items-center gap-2 text-xs font-semibold text-red-700 dark:text-rose-200">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Phone Number
            </label>
            <CountryPhoneInput
              value={phone}
              onChange={setPhone}
              placeholder="98765 43210"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1.5">
              Password
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                <Lock className="h-4 w-4" />
              </div>
              <input
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 dark:bg-[#0B1120]/80 dark:border-white/[0.1] dark:text-slate-100 dark:placeholder-slate-500 dark:focus:bg-[#0B1120] dark:focus:border-[#10B981] dark:focus:ring-[#10B981]/25 outline-none transition-all"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                title={showPassword ? 'Hide Password' : 'Show Password'}
                aria-label={showPassword ? 'Hide Password' : 'Show Password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white dark:bg-[#10B981] dark:hover:bg-emerald-400 dark:text-[#052E16] text-sm font-bold rounded-xl shadow-md shadow-blue-600/25 dark:shadow-emerald-950/40 transition-all cursor-pointer disabled:opacity-50"
          >
            {loading ? 'Signing In...' : 'Sign In'}
          </button>

          <div className="pt-2 text-center text-xs text-slate-500 dark:text-slate-400">
            Want to list rooms on Off-Campus?{' '}
            <button
              type="button"
              onClick={() => {
                handleDismiss();
                onOpenBecomeAgent();
              }}
              className="font-bold text-blue-600 dark:text-[#10B981] hover:underline cursor-pointer"
            >
              Apply to Become a House Agent
            </button>
          </div>

        </form>

      </div>
      </div>
    </ModalPortal>
  );
}
