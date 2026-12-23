import React, { useState, memo } from 'react';
import {
  Video,
  Zap,
  MessageCircle,
  FileCheck2,
  Ban,
  Smartphone,
  Download,
  ArrowRight,
  ShieldCheck,
  HeartHandshake,
  CalendarCheck2,
  Scale,
  Headphones,
  CheckCircle2
} from 'lucide-react';
import { usePwaInstall } from '../hooks/usePwaInstall';

const SAFETY_AND_OVERSIGHT_PILLARS = [
  {
    id: 'parents-safety-net',
    badge: '01 • Parents Safety Net',
    title: 'Safety Net for Overseas & Out-of-State Parents',
    description:
      'Parents sending 1st-year freshers abroad or to a new city no longer have to worry from afar. Off-Campus acts as your trusted local oversight partner after move-in.',
    icon: HeartHandshake,
    accentBar: 'bg-[#00B67A]',
    points: [
      'Verified house GPS coordinates & landlord contact registry kept securely on file for emergencies.',
      'Structured communication channel for parents to request safety check-ins or raise housing concerns.',
      'Real peace of mind for families and recruiting agencies—no unorganized broker disappearing after brokerage.'
    ]
  },
  {
    id: 'monthly-agency-checkups',
    badge: '02 • Monthly Oversight',
    title: 'Monthly Agency Checkups & FRRO Compliance',
    description:
      'Unlike one-time brokers who vanish the day you pay rent, our local agency conducts scheduled monthly checkups to keep living standards and legal documentation on track.',
    icon: CalendarCheck2,
    accentBar: 'bg-[#2563EB]',
    points: [
      'Routine monthly check-ins on room condition, water/power backup, and landlord adherence to terms.',
      'Valid Form C & verified residential address checks so international students meet FRRO requirements cleanly.',
      'Ongoing verification that electricity per-unit rates and AC/utility bills match what was agreed upfront.'
    ]
  },
  {
    id: 'dispute-support-system',
    badge: '03 • Dispute Resolution',
    title: 'Contact Support System for Any Dispute',
    description:
      'If a landlord alters rent or agreement terms after move-in, adds hidden electricity/AC charges, or unfairly withholds a refundable security deposit, students are never alone.',
    icon: Scale,
    accentBar: 'bg-[#ED3A56]',
    points: [
      'Direct escalation to our local Off-Campus Admin Support Desk for rapid, documented mediation.',
      'Trusted local representation protecting students against sudden rent hikes or unfair deposit deductions.',
      'One-tap WhatsApp support for urgent disputes, emergency assistance, or parent follow-ups.'
    ],
    hasSupportCta: true
  }
];

const EXPERIENCE_CARDS = [
  {
    id: 'video-verified',
    title: '100% Video Verified',
    description: 'Every room features a 3-part walkthrough of the Sleeping Room, Kitchen, and Washing Room.',
    icon: Video
  },
  {
    id: 'c-form',
    title: 'C-Form Provided (International Friendly)',
    description: 'Verified properties supporting Form C & FRRO registration for international university students.',
    icon: FileCheck2
  },
  {
    id: 'electricity',
    title: 'Exact Electricity Rates',
    description: 'See exact monthly rent and per-unit electricity rates (₹/unit) upfront with zero surprises.',
    icon: Zap
  },
  {
    id: 'no-brokerage',
    title: 'No Hidden Brokerage',
    description: 'Skip spammy listings and mystery charges. What you see on the card is what you pay.',
    icon: Ban
  },
  {
    id: 'whatsapp',
    title: 'Direct Agent WhatsApp',
    description: 'Message verified campus agents directly on WhatsApp to visit or reserve immediately.',
    icon: MessageCircle
  },
  {
    id: 'pwa-app',
    title: 'Fast PWA App Experience',
    description: 'Install Off-Campus directly to your home screen for instant, full-screen room browsing.',
    icon: Smartphone,
    isInstallCard: true
  }
];

const CARD_SHADOW_STYLE = { boxShadow: 'var(--oc-card-shadow)' };

function AboutPage({
  onNavigateHome,
  onNavigateRooms,
  onOpenContactSupport,
  onOpenBecomeAgent,
  onOpenAuthModal,
  onOpenAddModal,
  isAuthenticated = false
}) {
  const [installFeedback, setInstallFeedback] = useState('');
  const { isInstalled, isIos, triggerInstall } = usePwaInstall();

  const handleInstallButton = async () => {
    const res = await triggerInstall();
    if (res.outcome === 'accepted') {
      setInstallFeedback('Off-Campus installed! Launch it from your home screen.');
    } else if (res.outcome === 'already_installed') {
      setInstallFeedback('Off-Campus is already installed on this device.');
    } else if (res.outcome === 'ios_guide') {
      setInstallFeedback('In Safari: tap Share → Add to Home Screen → Add.');
    } else if (res.outcome === 'manual_guide') {
      setInstallFeedback('Open browser menu (⋮) → Install Off-Campus / Add to Home Screen.');
    }
  };

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-[#FFFFFF] dark:bg-[#0B1120] text-[#1F2937] dark:text-[#F8FAFC] font-['Plus_Jakarta_Sans','Inter',sans-serif] transition-colors duration-200">
      {/* ====================================================================
          1. FULL-WIDTH ABOUT US BANNER HERO (Portrait-Friendly Team Framing)
         ==================================================================== */}
      <section className="relative w-full h-[230px] sm:h-[320px] md:h-[400px] overflow-hidden bg-[#0B1120]">
        <img
          src="/about-agent-team.jpg"
          alt="Off-Campus student housing agent team"
          className="absolute inset-0 w-full h-full object-cover object-[center_20%] opacity-95"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(11, 17, 32, 0.08) 0%, rgba(11, 17, 32, 0.16) 52%, rgba(11, 17, 32, 0.86) 100%)'
          }}
          aria-hidden="true"
        />
        <div className="relative z-10 h-full max-w-4xl mx-auto px-3.5 sm:px-6 flex flex-col items-center justify-end pb-3.5 sm:pb-8 md:pb-10 text-center">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 sm:px-3 sm:py-1 rounded-full text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.06em] bg-[#0B1120]/75 backdrop-blur-xs text-[#34D399] border border-white/20 mb-1.5 sm:mb-2.5 whitespace-nowrap">
            <ShieldCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span className="sm:hidden">Verified Housing &amp; Oversight</span>
            <span className="hidden sm:inline">Verified Student Housing &amp; Oversight Portal</span>
          </span>
          <h1
            className="text-[26px] sm:text-[38px] md:text-[46px] font-extrabold tracking-[-0.02em] text-[#FFFFFF] leading-none"
            style={{ textShadow: '0 2px 14px rgba(0, 0, 0, 0.75)' }}
          >
            About Us
          </h1>
        </div>
      </section>

      {/* ====================================================================
          2. EDITORIAL STORY — TAILORED TO OFF-CAMPUS
         ==================================================================== */}
      <section
        aria-labelledby="about-story-heading"
        className="max-w-4xl mx-auto px-4 sm:px-6 pt-8 pb-6 sm:pt-14 sm:pb-10"
      >
        <h2 id="about-story-heading" className="sr-only">
          About Off-Campus
        </h2>

        <div className="space-y-4 sm:space-y-5 text-[14px] sm:text-[16px] leading-[1.7] sm:leading-[1.8] text-[#4B5563] dark:text-[#CBD5E1]">
          <p>
            <strong className="font-bold text-[#1F2937] dark:text-[#F8FAFC]">Off-Campus</strong> provides a
            convenient, accountable platform for university students to find and secure verified PG rooms and
            rental accommodation without landlord scams, hidden brokerage, or fake photos. We understand how
            difficult it is to find safe off-campus housing—especially for 1st-year freshers and international
            students arriving in a new country—so every room comes with a real{' '}
            <strong className="font-semibold text-[#1F2937] dark:text-[#F8FAFC]">
              3-part video walkthrough
            </strong>{' '}
            of the Sleeping Room, Kitchen, and Washing Room before you ever commit.
          </p>

          <p>
            Our mission goes far beyond move-in day. Too many off-campus students face altered rent agreements,
            surprise electricity or AC charges, unfair withholding of refundable security deposits, or missing
            FRRO / Form C documentation once unorganized brokers disappear. Off-Campus eliminates that risk by
            pairing transparent upfront pricing (exact monthly rent and ₹/unit electricity rates) with a{' '}
            <strong className="font-semibold text-[#1F2937] dark:text-[#F8FAFC]">
              Parents&apos; Safety Net
            </strong>
            ,{' '}
            <strong className="font-semibold text-[#1F2937] dark:text-[#F8FAFC]">
              monthly agency checkups
            </strong>
            , and a dedicated{' '}
            <strong className="font-semibold text-[#1F2937] dark:text-[#F8FAFC]">
              Contact Support &amp; Dispute Resolution system
            </strong>
            .
          </p>

          <p>
            Whether you are an overseas parent looking for structured local oversight, an education recruiting
            agency placing international student cohorts into verified Form C-ready homes, or a student searching
            for a comfortable PG near campus, we keep every house GPS location and verified landlord contact on
            file so you always have local backing and peace of mind.
          </p>

          <p>
            Explore our verified video tours or reach our Support Desk anytime you need honest off-campus housing,
            a monthly checkup update, or help resolving a housing dispute.
          </p>
        </div>

        <div className="mt-8 pt-6 border-t border-[#EBEBEB] dark:border-[#1E293B] text-center">
          <p className="text-[18px] sm:text-[20px] font-extrabold tracking-[-0.015em] text-[#1F2937] dark:text-[#F8FAFC]">
            Tour Real. Stay Protected!
          </p>
          <p className="text-[16px] sm:text-[18px] font-bold text-[#00B67A] dark:text-[#34D399] mt-0.5">
            Off-Campus.
          </p>
        </div>
      </section>

      {/* ====================================================================
          3. PARENTS SAFETY NET, MONTHLY AGENCY CHECKUPS & DISPUTE SUPPORT
         ==================================================================== */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-14 sm:space-y-16 pb-16 pt-2">
        <section aria-labelledby="safety-oversight-heading" className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.06em] text-[#00B67A] dark:text-[#34D399]">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Post-Move-In Accountability</span>
              </span>
              <h2
                id="safety-oversight-heading"
                className="mt-1.5 text-[24px] md:text-[28px] font-bold tracking-[-0.015em] text-[#1F2937] dark:text-[#F8FAFC]"
              >
                Parents Safety Net, Monthly Checkups &amp; Dispute Support
              </h2>
              <p className="mt-1.5 text-[14px] md:text-[16px] text-[#6B7280] dark:text-[#94A3B8]">
                Protecting students and overseas families long after move-in — closing landlord scam, FRRO, and zero-oversight gaps.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onOpenContactSupport && onOpenContactSupport('dispute')}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full bg-[#ED3A56] hover:bg-[#D62844] text-[#FFFFFF] text-[13px] font-bold transition-colors cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Headphones className="w-4 h-4 shrink-0" />
              <span>Open Support &amp; Dispute Desk</span>
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {SAFETY_AND_OVERSIGHT_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <article
                  key={pillar.id}
                  className="relative rounded-2xl bg-[#FFFFFF] dark:bg-[#141D2F] border border-[#EBEBEB] dark:border-[#1E293B] overflow-hidden flex flex-col justify-between transition-colors"
                  style={CARD_SHADOW_STYLE}
                >
                  <div className={`h-1.5 w-full ${pillar.accentBar}`} aria-hidden="true" />
                  <div className="p-6 flex-1 flex flex-col justify-between gap-5">
                    <div className="space-y-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="h-10 w-10 rounded-xl bg-[#ECFDF5] dark:bg-[#064E3B] border border-[#00B67A]/25 flex items-center justify-center text-[#00B67A] dark:text-[#34D399] shrink-0">
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-[0.04em] bg-[#F9FAFB] dark:bg-[#0F172A] text-[#4B5563] dark:text-[#CBD5E1] border border-[#EBEBEB] dark:border-[#1E293B]">
                          {pillar.badge}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-[17px] font-bold text-[#1F2937] dark:text-[#F8FAFC] leading-snug">
                          {pillar.title}
                        </h3>
                        <p className="text-[14px] text-[#6B7280] dark:text-[#94A3B8] mt-1.5 leading-relaxed">
                          {pillar.description}
                        </p>
                      </div>

                      <ul className="space-y-2 pt-1">
                        {pillar.points.map((pt) => (
                          <li
                            key={pt}
                            className="flex items-start gap-2 text-[13px] text-[#374151] dark:text-[#CBD5E1] leading-snug"
                          >
                            <CheckCircle2 className="w-4 h-4 text-[#00B67A] dark:text-[#34D399] shrink-0 mt-0.5" />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {pillar.hasSupportCta && (
                      <div className="pt-2 border-t border-[#EBEBEB] dark:border-[#1E293B] flex items-center">
                        <button
                          type="button"
                          onClick={() => onOpenContactSupport && onOpenContactSupport('dispute')}
                          className="w-full min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#ED3A56] hover:bg-[#D62844] text-[#FFFFFF] text-[13px] font-bold transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Headphones className="w-4 h-4 shrink-0" />
                          <span>Report a Dispute / Contact Support</span>
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* ====================================================================
            4. WHY STUDENTS CHOOSE OFF-CAMPUS (MOVED FROM HOMEPAGE)
           ==================================================================== */}
        <section aria-labelledby="why-offcampus-heading" className="space-y-6">
          <div className="max-w-2xl">
            <h2
              id="why-offcampus-heading"
              className="text-[24px] md:text-[28px] font-bold tracking-[-0.015em] text-[#1F2937] dark:text-[#F8FAFC]"
            >
              Why students choose Off-Campus
            </h2>
            <p className="mt-1.5 text-[14px] md:text-[16px] text-[#6B7280] dark:text-[#94A3B8]">
              Built for university life — honest tours, upfront bills, and international C-Form support.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {EXPERIENCE_CARDS.map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.id}
                  className="p-6 rounded-2xl bg-[#FFFFFF] dark:bg-[#141D2F] border border-[#EBEBEB] dark:border-[#1E293B] hover:border-[#D1D5DB] dark:hover:border-[#334155] transition-colors flex flex-col justify-between gap-4"
                  style={CARD_SHADOW_STYLE}
                >
                  <div className="space-y-3">
                    <div className="h-10 w-10 rounded-xl bg-[#ECFDF5] dark:bg-[#064E3B] border border-[#00B67A]/25 flex items-center justify-center text-[#00B67A] dark:text-[#34D399]">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="text-[16px] font-bold text-[#1F2937] dark:text-[#F8FAFC]">
                        {card.title}
                      </h3>
                      <p className="text-[14px] text-[#6B7280] dark:text-[#94A3B8] mt-1.5 leading-relaxed">
                        {card.description}
                      </p>
                    </div>
                  </div>

                  {card.isInstallCard && (
                    <div className="space-y-2 pt-1">
                      <button
                        type="button"
                        onClick={handleInstallButton}
                        className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-5 py-2.5 rounded-full bg-[#ED3A56] hover:bg-[#D62844] text-[#FFFFFF] text-[13px] font-bold transition-colors cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isInstalled
                            ? 'App Installed'
                            : isIos
                            ? 'Install App (iOS Guide)'
                            : 'Install App'}
                        </span>
                      </button>
                      {installFeedback && (
                        <p className="text-[12px] font-medium text-[#00B67A] dark:text-[#34D399] leading-snug">
                          {installFeedback}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Bottom CTA Banner */}
        <section aria-labelledby="about-cta-heading">
          <div
            className="rounded-2xl bg-[#F9FAFB] dark:bg-[#141D2F] border border-[#EBEBEB] dark:border-[#1E293B] p-7 sm:p-10 text-center transition-colors"
            style={CARD_SHADOW_STYLE}
          >
            <div className="max-w-xl mx-auto space-y-4">
              <h2
                id="about-cta-heading"
                className="text-[22px] md:text-[28px] font-bold tracking-[-0.02em] text-[#1F2937] dark:text-[#F8FAFC]"
              >
                Need help with a room, parent check-in, or dispute?
              </h2>
              <p className="text-[14px] md:text-[15px] text-[#6B7280] dark:text-[#94A3B8] leading-relaxed">
                Explore verified 3-part video tours or contact the Off-Campus Support Desk directly for fast local assistance.
              </p>
              <div className="pt-1 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => onNavigateRooms && onNavigateRooms({})}
                  className="inline-flex items-center justify-center gap-2 px-6 sm:px-7 py-3 rounded-full bg-[#ED3A56] hover:bg-[#D62844] text-[#FFFFFF] font-bold text-[14px] transition-colors cursor-pointer"
                >
                  <span>Explore Room Tours</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => onOpenContactSupport && onOpenContactSupport('general')}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full border border-[#EBEBEB] dark:border-[#1E293B] bg-[#FFFFFF] dark:bg-[#0B1120] hover:bg-[#F9FAFB] dark:hover:bg-[#1E293B] text-[#00B67A] dark:text-[#34D399] font-bold text-[14px] transition-colors cursor-pointer"
                >
                  <Headphones className="w-4 h-4" />
                  <span>Contact Support</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* COMPACT SOLID FOOTER */}
      <footer className="border-t border-[#EBEBEB] dark:border-[#1E293B] bg-[#FFFFFF] dark:bg-[#0B1120] transition-colors duration-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col md:flex-row items-center justify-between gap-5">
          <button
            type="button"
            onClick={() => onNavigateHome && onNavigateHome()}
            className="flex items-center gap-3 text-left cursor-pointer"
          >
            <img
              src="/off-campus-logo.png"
              alt="Off-Campus"
              className="w-9 h-9 rounded-full object-cover border border-[#EBEBEB] dark:border-[#1E293B]"
            />
            <div>
              <p className="text-[15px] font-bold text-[#1F2937] dark:text-[#F8FAFC] leading-none">
                Off-Campus
              </p>
              <p className="text-[12px] text-[#6B7280] dark:text-[#94A3B8] mt-1">
                Student Housing &amp; PG Video Tours
              </p>
            </div>
          </button>

          <nav aria-label="Footer navigation" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[13px] font-semibold text-[#1F2937] dark:text-[#E2E8F0]">
            <button
              type="button"
              onClick={() => onNavigateHome && onNavigateHome()}
              className="hover:text-[#ED3A56] dark:hover:text-[#FB7185] transition-colors cursor-pointer"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => onNavigateRooms && onNavigateRooms({})}
              className="hover:text-[#ED3A56] dark:hover:text-[#FB7185] transition-colors cursor-pointer"
            >
              Explore Rooms
            </button>
            <button
              type="button"
              onClick={() => onOpenContactSupport && onOpenContactSupport('dispute')}
              className="hover:text-[#ED3A56] dark:hover:text-[#FB7185] transition-colors cursor-pointer"
            >
              Contact Support
            </button>
            <button
              type="button"
              onClick={onOpenBecomeAgent}
              className="hover:text-[#ED3A56] dark:hover:text-[#FB7185] transition-colors cursor-pointer"
            >
              Become an Agent
            </button>
            <button
              type="button"
              onClick={onOpenAddModal}
              className="hover:text-[#ED3A56] dark:hover:text-[#FB7185] transition-colors cursor-pointer"
            >
              Add Room Tour
            </button>
            {!isAuthenticated && (
              <button
                type="button"
                onClick={onOpenAuthModal}
                className="hover:text-[#ED3A56] dark:hover:text-[#FB7185] transition-colors cursor-pointer"
              >
                Sign In
              </button>
            )}
          </nav>

          <p className="text-[12px] text-[#6B7280] dark:text-[#64748B]">
            © {new Date().getFullYear()} Off-Campus. All rights reserved.
          </p>
        </div>
      </footer>
    </div>
  );
}

export default memo(AboutPage);
