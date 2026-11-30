export const PRICE_TIERS = [
  {
    id: 'tier-5k',
    title: '₹5k Budget Rooms',
    rangeLabel: 'Up to ₹5,499/mo',
    accentDot: 'bg-emerald-500',
    badgeClass: 'bg-emerald-100/90 text-emerald-800 border-emerald-200 dark:bg-[#10B981]/15 dark:text-[#10B981] dark:border-[#10B981]/30',
    bandClass: 'bg-emerald-50/45 border-emerald-200/65 dark:bg-[#101829]/85 dark:border-white/[0.08]',
    fadeVar: 'var(--tier-fade-5k)',
    match: (rent) => rent <= 5499
  },
  {
    id: 'tier-6k',
    title: '₹6k Rooms',
    rangeLabel: '₹5,500 – ₹6,499/mo',
    accentDot: 'bg-blue-500 dark:bg-[#10B981]',
    badgeClass: 'bg-blue-100/80 text-blue-800 border-blue-200 dark:bg-[#10B981]/15 dark:text-[#10B981] dark:border-[#10B981]/30',
    bandClass: 'bg-white/90 border-slate-200/85 shadow-2xs dark:bg-[#141D2F]/55 dark:border-white/[0.08]',
    fadeVar: 'var(--tier-fade-6k)',
    match: (rent) => rent >= 5500 && rent <= 6499
  },
  {
    id: 'tier-7k',
    title: '₹7k Rooms',
    rangeLabel: '₹6,500 – ₹7,499/mo',
    accentDot: 'bg-sky-500',
    badgeClass: 'bg-sky-100/80 text-sky-800 border-sky-200 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/30',
    bandClass: 'bg-sky-50/45 border-sky-200/65 dark:bg-[#101829]/85 dark:border-white/[0.08]',
    fadeVar: 'var(--tier-fade-7k)',
    match: (rent) => rent >= 6500 && rent <= 7499
  },
  {
    id: 'tier-8k',
    title: '₹8k Rooms',
    rangeLabel: '₹7,500 – ₹8,499/mo',
    accentDot: 'bg-indigo-500 dark:bg-[#10B981]',
    badgeClass: 'bg-indigo-100/80 text-indigo-800 border-indigo-200 dark:bg-[#10B981]/15 dark:text-[#10B981] dark:border-[#10B981]/30',
    bandClass: 'bg-white/90 border-slate-200/85 shadow-2xs dark:bg-[#141D2F]/55 dark:border-white/[0.08]',
    fadeVar: 'var(--tier-fade-8k)',
    match: (rent) => rent >= 7500 && rent <= 8499
  },
  {
    id: 'tier-9k',
    title: '₹9k Rooms',
    rangeLabel: '₹8,500 – ₹9,499/mo',
    accentDot: 'bg-violet-500',
    badgeClass: 'bg-violet-100/80 text-violet-800 border-violet-200 dark:bg-violet-500/15 dark:text-violet-300 dark:border-violet-400/30',
    bandClass: 'bg-violet-50/40 border-violet-200/65 dark:bg-[#101829]/85 dark:border-white/[0.08]',
    fadeVar: 'var(--tier-fade-9k)',
    match: (rent) => rent >= 8500 && rent <= 9499
  },
  {
    id: 'tier-10k',
    title: '₹10k Premium Rooms',
    rangeLabel: '₹9,500+/mo',
    accentDot: 'bg-amber-500',
    badgeClass: 'bg-amber-100/90 text-amber-900 border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30',
    bandClass: 'bg-amber-50/45 border-amber-200/70 dark:bg-[#101829]/85 dark:border-white/[0.08]',
    fadeVar: 'var(--tier-fade-10k)',
    match: (rent) => rent >= 9500
  }
];
