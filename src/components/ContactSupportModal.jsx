import React, { useState } from 'react';
import {
  X,
  Headphones,
  ShieldAlert,
  HeartHandshake,
  FileCheck2,
  MessageCircle,
  HelpCircle,
  CheckCircle2,
  AlertCircle,
  Loader2
} from 'lucide-react';
import ModalPortal from './ModalPortal';

const SUPPORT_TOPICS = [
  {
    id: 'dispute',
    label: 'Landlord / Deposit Dispute',
    description: 'Altered rent terms, hidden electricity/AC charges, or withheld security deposit.',
    icon: ShieldAlert
  },
  {
    id: 'parent',
    label: 'Parents Safety Net / Check-In',
    description: 'Overseas parent inquiry, living condition checkup, or emergency contact check.',
    icon: HeartHandshake
  },
  {
    id: 'frro',
    label: 'FRRO & Form C Compliance',
    description: 'Form C registration assistance or verified residential address confirmation.',
    icon: FileCheck2
  },
  {
    id: 'general',
    label: 'General Room & Agency Support',
    description: 'Room tour questions, monthly agency checkups, or booking guidance.',
    icon: HelpCircle
  }
];

const SUPPORT_PHONE_RAW = '919041543868';

export default function ContactSupportModal({ isOpen, onClose, initialTopic = 'dispute', onTicketSubmitted }) {
  const [selectedTopic, setSelectedTopic] = useState(initialTopic);
  const [senderName, setSenderName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [pgRoomName, setPgRoomName] = useState('');
  const [landlordName, setLandlordName] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [submittedTicket, setSubmittedTicket] = useState(null);

  if (!isOpen) return null;

  const activeTopicObj = SUPPORT_TOPICS.find((t) => t.id === selectedTopic) || SUPPORT_TOPICS[0];

  const buildWhatsAppUrl = (ticket) => {
    const lines = [
      'Hello Off-Campus Support Desk,',
      ticket?.id ? `Ticket ID: ${ticket.id}` : null,
      `Category: ${activeTopicObj.label}`,
      `Name (Student / Parent): ${ticket?.senderName || senderName.trim()}`,
      `Contact Number: ${ticket?.contactPhone || contactPhone.trim()}`,
      (ticket?.pgRoomName || pgRoomName.trim()) ? `PG / Room / Area: ${ticket?.pgRoomName || pgRoomName.trim()}` : null,
      (ticket?.landlordName || landlordName.trim()) ? `Landlord Name: ${ticket?.landlordName || landlordName.trim()}` : null,
      `Details: ${(ticket?.details || details.trim()) || `I need assistance regarding ${activeTopicObj.label.toLowerCase()}.`}`
    ].filter(Boolean);

    return `https://wa.me/${SUPPORT_PHONE_RAW}?text=${encodeURIComponent(lines.join('\n'))}`;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmedName = senderName.trim();
    const trimmedPhone = contactPhone.trim();
    const digitsOnly = trimmedPhone.replace(/[^\d]/g, '');

    if (!trimmedName) {
      setFormError('Please enter your full name so our support team knows who to assist.');
      return;
    }

    if (!trimmedPhone || digitsOnly.length < 7) {
      setFormError('Please provide a valid contact number so we can get back in touch with you.');
      return;
    }

    setFormError('');
    setSubmitting(true);

    try {
      const res = await fetch('/api/support-tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          category: selectedTopic,
          senderName: trimmedName,
          contactPhone: trimmedPhone,
          pgRoomName: pgRoomName.trim(),
          landlordName: landlordName.trim(),
          details: details.trim()
        })
      });

      const rawText = await res.text();
      let data = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {};
      }

      if (!res.ok || !data.success || !data.data) {
        setFormError(data.message || `Could not submit request (HTTP ${res.status}). Please try again.`);
        return;
      }

      const saved = data.data;
      setSubmittedTicket(saved);
      if (onTicketSubmitted) {
        onTicketSubmitted(saved);
      }

      // Open WhatsApp immediately with Ticket ID + details so Admin gets instant alert alongside Neon Postgres record
      const waUrl = buildWhatsAppUrl(saved);
      window.open(waUrl, '_blank', 'noopener,noreferrer');
    } catch (err) {
      console.error('Support ticket submission error:', err);
      setFormError('Could not connect to server to save your request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalPortal isOpen={isOpen} tier="base" onClose={onClose} closeOnEscape={!submitting}>
      <div
        onClick={(e) => {
          if (!submitting && e.target === e.currentTarget) onClose();
        }}
        role="dialog"
        aria-modal="true"
        aria-label="Contact Off-Campus Support & Dispute Desk"
        className="fixed inset-0 overflow-y-auto bg-slate-950/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-5 pt-[calc(1rem+env(safe-area-inset-top))]"
      >
        <div className="bg-[#FFFFFF] dark:bg-[#141D2F] text-[#1F2937] dark:text-[#F8FAFC] rounded-t-3xl sm:rounded-3xl shadow-2xl w-full max-w-xl sm:my-auto overflow-hidden border-t sm:border border-[#EBEBEB] dark:border-[#1E293B] animate-in fade-in slide-in-from-bottom-4 sm:zoom-in-95 duration-150">
          {/* Header */}
          <div className="flex items-center justify-between gap-2.5 px-4 py-3 sm:px-6 sm:py-4 border-b border-[#EBEBEB] dark:border-[#1E293B] bg-[#0B1120] text-white">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-[#00B67A]/20 border border-[#00B67A]/40 text-[#34D399] flex items-center justify-center shrink-0">
                <Headphones className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-extrabold text-white leading-tight truncate">
                  Contact Support &amp; Dispute Desk
                </h2>
                <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5 truncate">
                  Logged directly to the Off-Campus Admin Desk
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              aria-label="Close Contact Support"
              className="min-h-[42px] min-w-[42px] flex items-center justify-center rounded-full text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0 disabled:opacity-40"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {submittedTicket ? (
            <div className="p-5 sm:p-6 space-y-4 text-center">
              <div className="h-12 w-12 rounded-2xl bg-[#ECFDF5] dark:bg-[#064E3B] border border-[#00B67A]/35 text-[#00B67A] dark:text-[#34D399] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-extrabold text-[#1F2937] dark:text-[#F8FAFC]">
                  Support Request Logged!
                </h3>
                <p className="text-xs text-[#6B7280] dark:text-[#94A3B8]">
                  Ticket ID:{' '}
                  <strong className="font-mono text-[#047857] dark:text-[#34D399]">{submittedTicket.id}</strong>
                </p>
                <p className="text-xs text-[#6B7280] dark:text-[#94A3B8] max-w-md mx-auto leading-relaxed pt-1">
                  Your request has been saved to the Off-Campus Support Desk database for admin review. Our team will reach out to <strong className="text-[#1F2937] dark:text-[#F8FAFC]">{submittedTicket.contactPhone}</strong>.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2.5 pt-2">
                <a
                  href={buildWhatsAppUrl(submittedTicket)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-full bg-[#00B67A] hover:bg-[#059669] text-[#FFFFFF] text-xs sm:text-sm font-bold transition-colors"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>Open WhatsApp Support Chat</span>
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-full border border-[#EBEBEB] dark:border-[#1E293B] bg-[#F9FAFB] dark:bg-[#0F172A] hover:bg-[#F3F4F6] dark:hover:bg-[#1E293B] text-[#1F2937] dark:text-[#F8FAFC] text-xs sm:text-sm font-bold transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="p-4 sm:p-5 pb-[calc(1rem+env(safe-area-inset-bottom))] sm:pb-5 space-y-3 max-h-[82dvh] overflow-y-auto">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-500/35 flex items-center gap-2 text-xs font-semibold text-rose-700 dark:text-rose-200">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Topic Selector */}
              <div className="space-y-1.5">
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">
                  Select Support Category
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SUPPORT_TOPICS.map((topic) => {
                    const Icon = topic.icon;
                    const isActive = selectedTopic === topic.id;
                    return (
                      <button
                        key={topic.id}
                        type="button"
                        onClick={() => setSelectedTopic(topic.id)}
                        className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-2.5 ${
                          isActive
                            ? 'bg-[#ECFDF5] dark:bg-[#064E3B]/50 border-[#00B67A] ring-1 ring-[#00B67A]/30'
                            : 'bg-[#F9FAFB] dark:bg-[#0F172A] border-[#EBEBEB] dark:border-[#1E293B] hover:border-[#D1D5DB] dark:hover:border-[#334155]'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 mt-0.5 shrink-0 ${
                            isActive ? 'text-[#00B67A] dark:text-[#34D399]' : 'text-[#6B7280] dark:text-[#94A3B8]'
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-[#1F2937] dark:text-[#F8FAFC] leading-tight">
                            {topic.label}
                          </p>
                          <p className="text-[11px] text-[#6B7280] dark:text-[#94A3B8] mt-0.5 leading-snug">
                            {topic.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Required Name + Contact Number */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8] mb-1">
                    Your Full Name <span className="text-[#ED3A56]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={senderName}
                    onChange={(e) => {
                      setSenderName(e.target.value);
                      if (formError) setFormError('');
                    }}
                    placeholder="Student or parent full name"
                    className="w-full px-3 py-2 rounded-xl bg-[#F9FAFB] dark:bg-[#0F172A] border border-[#EBEBEB] dark:border-[#1E293B] focus:border-[#00B67A] outline-none text-xs text-[#1F2937] dark:text-[#F8FAFC] placeholder-[#9CA3AF]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8] mb-1">
                    Your Contact Number <span className="text-[#ED3A56]">*</span>
                  </label>
                  <input
                    type="tel"
                    required
                    value={contactPhone}
                    onChange={(e) => {
                      setContactPhone(e.target.value);
                      if (formError) setFormError('');
                    }}
                    placeholder="Number we can reach you on (with country code)"
                    className="w-full px-3 py-2 rounded-xl bg-[#F9FAFB] dark:bg-[#0F172A] border border-[#EBEBEB] dark:border-[#1E293B] focus:border-[#00B67A] outline-none text-xs text-[#1F2937] dark:text-[#F8FAFC] placeholder-[#9CA3AF]"
                  />
                </div>
              </div>

              {/* PG / Room Name + Landlord Name (for tracking repeat-dispute landlords) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8] mb-1">
                    PG / Room Name or Area (Optional)
                  </label>
                  <input
                    type="text"
                    value={pgRoomName}
                    onChange={(e) => setPgRoomName(e.target.value)}
                    placeholder="e.g. Law Gate PG, Room 12"
                    className="w-full px-3 py-2 rounded-xl bg-[#F9FAFB] dark:bg-[#0F172A] border border-[#EBEBEB] dark:border-[#1E293B] focus:border-[#00B67A] outline-none text-xs text-[#1F2937] dark:text-[#F8FAFC] placeholder-[#9CA3AF]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8] mb-1">
                    Landlord Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={landlordName}
                    onChange={(e) => setLandlordName(e.target.value)}
                    placeholder="Helps flag repeat-dispute landlords"
                    className="w-full px-3 py-2 rounded-xl bg-[#F9FAFB] dark:bg-[#0F172A] border border-[#EBEBEB] dark:border-[#1E293B] focus:border-[#00B67A] outline-none text-xs text-[#1F2937] dark:text-[#F8FAFC] placeholder-[#9CA3AF]"
                  />
                </div>
              </div>

              {/* Issue / Request Description */}
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8] mb-1">
                  Describe Your Issue or Request (Optional)
                </label>
                <textarea
                  rows={2}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="e.g. rent/electricity issue, deposit dispute, Form C, or parent checkup..."
                  className="w-full px-3 py-2 rounded-xl bg-[#F9FAFB] dark:bg-[#0F172A] border border-[#EBEBEB] dark:border-[#1E293B] focus:border-[#00B67A] outline-none text-xs text-[#1F2937] dark:text-[#F8FAFC] placeholder-[#9CA3AF] resize-none"
                />
              </div>

              {/* Assurance Note */}
              <div className="p-2.5 rounded-xl bg-[#ECFDF5] dark:bg-[#064E3B]/40 border border-[#00B67A]/30 flex items-start gap-2 text-[11px] text-[#065F46] dark:text-[#A7F3D0] leading-snug">
                <CheckCircle2 className="w-4 h-4 text-[#00B67A] dark:text-[#34D399] shrink-0 mt-0.5" />
                <span>
                  Saved directly to our Admin Desk database to track repeat-dispute landlords, schedule monthly checkups, and resolve student &amp; parent cases fast.
                </span>
              </div>

              {/* Primary Submit + WhatsApp Action Button (No Call Option) */}
              <div className="pt-0.5">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-full bg-[#00B67A] hover:bg-[#059669] active:scale-[0.99] disabled:opacity-60 text-[#FFFFFF] text-xs sm:text-sm font-bold transition-all cursor-pointer"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                      <span>Saving &amp; Opening WhatsApp...</span>
                    </>
                  ) : (
                    <>
                      <MessageCircle className="w-4 h-4 shrink-0" />
                      <span>Submit &amp; Send to WhatsApp Support Desk</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </ModalPortal>
  );
}
