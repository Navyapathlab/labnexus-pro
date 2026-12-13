export type AppThemeId = 
  | 'emerald-teal' 
  | 'ocean-blue' 
  | 'dark-slate' 
  | 'royal-violet' 
  | 'warm-amber'
  | 'crimson-rose'
  | 'midnight-cyan';

export interface ThemeConfig {
  id: AppThemeId;
  name: string;
  hindiName?: string;
  description: string;
  badge: string;
  category: 'Modern Medical' | 'Corporate Pro' | 'High Contrast' | 'Premium Creative' | 'Energetic Warm';
  previewColors: {
    primary: string;
    secondary: string;
    accent: string;
    bg: string;
    surface: string;
    text: string;
  };
  // CSS token mappings
  primary: string; // e.g. #0d9488
  primaryHover: string;
  primaryLight: string;
  primaryRing: string;
  primaryDark: string; // Modal headers & deep accents (e.g. #004D40)
  primaryMedium: string; // Primary buttons & icons (e.g. #00695C)
  accent: string;
  sidebarBg: string;
  sidebarActiveBg: string;
  sidebarText: string;
  sidebarActiveText: string;
  topbarBg: string; // Used for Top Application Bar
  topbarBorder: string;
  topbarText: string;
  cardBorderHover: string;
  badgeBg: string;
  badgeText: string;
  gradientHeader: string;
  buttonGradient: string;
}

export const APP_THEMES: Record<AppThemeId, ThemeConfig> = {
  'emerald-teal': {
    id: 'emerald-teal',
    name: 'Emerald Teal',
    hindiName: 'Emerald Teal (Standard Medical)',
    description: 'Clean clinical-grade medical aesthetic with refreshing emerald accents, rich teal header, and soft clinical highlights.',
    badge: 'Standard Lab',
    category: 'Modern Medical',
    previewColors: {
      primary: '#0d9488',
      secondary: '#0f766e',
      accent: '#14b8a6',
      bg: '#f8fafc',
      surface: '#ffffff',
      text: '#0f172a',
    },
    primary: '#0d9488',
    primaryHover: '#0f766e',
    primaryLight: '#ecfdf5',
    primaryRing: 'rgba(13, 148, 136, 0.35)',
    primaryDark: '#004D40',
    primaryMedium: '#00695C',
    accent: '#14b8a6',
    sidebarBg: '#ffffff',
    sidebarActiveBg: '#ecfdf5',
    sidebarText: '#475569',
    sidebarActiveText: '#065f46',
    topbarBg: '#ffffff',
    topbarBorder: '#e2e8f0',
    topbarText: '#0f172a',
    cardBorderHover: '#a7f3d0',
    badgeBg: '#d1fae5',
    badgeText: '#065f46',
    gradientHeader: 'from-teal-700 via-emerald-700 to-teal-800',
    buttonGradient: 'from-teal-600 to-emerald-600 hover:from-teal-700 hover:to-emerald-700',
  },
  'ocean-blue': {
    id: 'ocean-blue',
    name: 'Ocean Blue',
    hindiName: 'Ocean Blue (Corporate Pro)',
    description: 'High-trust sapphire and deep marine blue palette trusted by hospital networks & research diagnostics.',
    badge: 'Hospital Grade',
    category: 'Corporate Pro',
    previewColors: {
      primary: '#2563eb',
      secondary: '#1d4ed8',
      accent: '#38bdf8',
      bg: '#f8fafc',
      surface: '#ffffff',
      text: '#0f172a',
    },
    primary: '#2563eb',
    primaryHover: '#1d4ed8',
    primaryLight: '#eff6ff',
    primaryRing: 'rgba(37, 99, 235, 0.35)',
    primaryDark: '#1e3a8a',
    primaryMedium: '#1d4ed8',
    accent: '#38bdf8',
    sidebarBg: '#ffffff',
    sidebarActiveBg: '#eff6ff',
    sidebarText: '#475569',
    sidebarActiveText: '#1e40af',
    topbarBg: '#ffffff',
    topbarBorder: '#dbeafe',
    topbarText: '#0f172a',
    cardBorderHover: '#bfdbfe',
    badgeBg: '#dbeafe',
    badgeText: '#1e40af',
    gradientHeader: 'from-blue-700 via-sky-700 to-indigo-800',
    buttonGradient: 'from-blue-600 to-sky-600 hover:from-blue-700 hover:to-sky-700',
  },
  'dark-slate': {
    id: 'dark-slate',
    name: 'Dark Slate',
    hindiName: 'Dark Slate (High Contrast)',
    description: 'Executive dark charcoal and slate palette designed for low-light lab environments and eye comfort.',
    badge: 'Pro Dark Mode',
    category: 'High Contrast',
    previewColors: {
      primary: '#3b82f6',
      secondary: '#1e293b',
      accent: '#38bdf8',
      bg: '#0f172a',
      surface: '#1e293b',
      text: '#f8fafc',
    },
    primary: '#3b82f6',
    primaryHover: '#2563eb',
    primaryLight: '#1e293b',
    primaryRing: 'rgba(59, 130, 246, 0.4)',
    primaryDark: '#0f172a',
    primaryMedium: '#1e293b',
    accent: '#38bdf8',
    sidebarBg: '#0f172a',
    sidebarActiveBg: '#1e293b',
    sidebarText: '#94a3b8',
    sidebarActiveText: '#38bdf8',
    topbarBg: '#0f172a',
    topbarBorder: '#334155',
    topbarText: '#f8fafc',
    cardBorderHover: '#475569',
    badgeBg: '#1e293b',
    badgeText: '#38bdf8',
    gradientHeader: 'from-slate-900 via-slate-800 to-zinc-900',
    buttonGradient: 'from-slate-700 to-slate-900 hover:from-slate-800 hover:to-black',
  },
  'royal-violet': {
    id: 'royal-violet',
    name: 'Royal Violet',
    hindiName: 'Royal Violet (Premium Edition)',
    description: 'Sophisticated royal purple and deep violet theme for premium clinics, wellness centers, and specialty genomics.',
    badge: 'Specialty Clinic',
    category: 'Premium Creative',
    previewColors: {
      primary: '#7c3aed',
      secondary: '#6d28d9',
      accent: '#c084fc',
      bg: '#faf5ff',
      surface: '#ffffff',
      text: '#1e1b4b',
    },
    primary: '#7c3aed',
    primaryHover: '#6d28d9',
    primaryLight: '#faf5ff',
    primaryRing: 'rgba(124, 58, 237, 0.35)',
    primaryDark: '#4c1d95',
    primaryMedium: '#6d28d9',
    accent: '#c084fc',
    sidebarBg: '#ffffff',
    sidebarActiveBg: '#f3e8ff',
    sidebarText: '#4b5563',
    sidebarActiveText: '#6b21a8',
    topbarBg: '#ffffff',
    topbarBorder: '#e9d5ff',
    topbarText: '#1e1b4b',
    cardBorderHover: '#e9d5ff',
    badgeBg: '#f3e8ff',
    badgeText: '#6b21a8',
    gradientHeader: 'from-purple-800 via-violet-700 to-purple-900',
    buttonGradient: 'from-purple-600 to-violet-600 hover:from-purple-700 hover:to-violet-700',
  },
  'warm-amber': {
    id: 'warm-amber',
    name: 'Warm Amber',
    hindiName: 'Warm Amber (Energy Edition)',
    description: 'Vibrant golden amber and honey-bronze palette offering warm friendly ambiance for patient-facing diagnostics.',
    badge: 'Patient Friendly',
    category: 'Energetic Warm',
    previewColors: {
      primary: '#d97706',
      secondary: '#b45309',
      accent: '#fbbf24',
      bg: '#fffbeb',
      surface: '#ffffff',
      text: '#451a03',
    },
    primary: '#d97706',
    primaryHover: '#b45309',
    primaryLight: '#fffbeb',
    primaryRing: 'rgba(217, 119, 6, 0.35)',
    primaryDark: '#78350f',
    primaryMedium: '#b45309',
    accent: '#fbbf24',
    sidebarBg: '#ffffff',
    sidebarActiveBg: '#fef3c7',
    sidebarText: '#4b5563',
    sidebarActiveText: '#92400e',
    topbarBg: '#ffffff',
    topbarBorder: '#fde68a',
    topbarText: '#451a03',
    cardBorderHover: '#fde68a',
    badgeBg: '#fef3c7',
    badgeText: '#92400e',
    gradientHeader: 'from-amber-700 via-orange-700 to-amber-800',
    buttonGradient: 'from-amber-600 to-orange-600 hover:from-amber-700 hover:to-orange-700',
  },
  'crimson-rose': {
    id: 'crimson-rose',
    name: 'Crimson Rose',
    hindiName: 'Crimson Rose (Cardiology & Emergency)',
    description: 'Vibrant ruby-crimson and rose palette designed for cardiology centers, emergency triage & urgent diagnostics.',
    badge: 'Urgent Care',
    category: 'Modern Medical',
    previewColors: {
      primary: '#e11d48',
      secondary: '#be123c',
      accent: '#fb7185',
      bg: '#fff1f2',
      surface: '#ffffff',
      text: '#4c0519',
    },
    primary: '#e11d48',
    primaryHover: '#be123c',
    primaryLight: '#fff1f2',
    primaryRing: 'rgba(225, 29, 72, 0.35)',
    primaryDark: '#881337',
    primaryMedium: '#be123c',
    accent: '#fb7185',
    sidebarBg: '#ffffff',
    sidebarActiveBg: '#ffe4e6',
    sidebarText: '#475569',
    sidebarActiveText: '#9f1239',
    topbarBg: '#ffffff',
    topbarBorder: '#fecdd3',
    topbarText: '#4c0519',
    cardBorderHover: '#fecdd3',
    badgeBg: '#ffe4e6',
    badgeText: '#9f1239',
    gradientHeader: 'from-rose-700 via-red-700 to-rose-900',
    buttonGradient: 'from-rose-600 to-red-600 hover:from-rose-700 hover:to-red-700',
  },
  'midnight-cyan': {
    id: 'midnight-cyan',
    name: 'Midnight Cyan',
    hindiName: 'Midnight Cyan (Hi-Tech Automation)',
    description: 'High-tech deep cyan and marine ocean palette engineered for automated biochemical analyzers & digital pathology.',
    badge: 'Hi-Tech Bio',
    category: 'Modern Medical',
    previewColors: {
      primary: '#0891b2',
      secondary: '#0e7490',
      accent: '#22d3ee',
      bg: '#ecfeff',
      surface: '#ffffff',
      text: '#083344',
    },
    primary: '#0891b2',
    primaryHover: '#0e7490',
    primaryLight: '#ecfeff',
    primaryRing: 'rgba(8, 145, 178, 0.35)',
    primaryDark: '#164e63',
    primaryMedium: '#0e7490',
    accent: '#22d3ee',
    sidebarBg: '#ffffff',
    sidebarActiveBg: '#cffafe',
    sidebarText: '#475569',
    sidebarActiveText: '#155e75',
    topbarBg: '#ffffff',
    topbarBorder: '#a5f3fc',
    topbarText: '#083344',
    cardBorderHover: '#a5f3fc',
    badgeBg: '#cffafe',
    badgeText: '#155e75',
    gradientHeader: 'from-cyan-700 via-teal-700 to-cyan-900',
    buttonGradient: 'from-cyan-600 to-teal-600 hover:from-cyan-700 hover:to-teal-700',
  },
};
