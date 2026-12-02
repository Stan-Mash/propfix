// Cantor V4 — Architectural Emerald Design System

export const colors = {
  // Primary brand
  emerald: '#0D6E4F',          // Architectural Emerald — CTAs, active states
  gold: '#D4A017',             // Warm Gold — accent badges only, use sparingly

  // Canvas & surfaces
  background: '#F8FAFC',
  surface: '#FFFFFF',
  surfaceAlt: '#F1F5F9',
  inputBg: '#F8FAFC',

  // Borders
  border: '#E2E8F0',
  borderStrong: '#CBD5E1',

  // Text hierarchy (all pass 4.5:1 on white)
  text: '#0F172A',             // primary
  textSecondary: '#52606D',    // secondary — never lighter than #767676
  textMuted: '#94A3B8',

  // Semantic status colours
  success: '#065F46',
  successMid: '#059669',
  successBg: '#D1FAE5',
  successBorder: '#6EE7B7',

  warning: '#78350F',
  warningMid: '#B45309',
  warningBg: '#FEF3C7',
  warningBorder: '#F59E0B',

  danger: '#7F1D1D',
  dangerMid: '#B91C1C',
  dangerBg: '#FEE2E2',
  dangerBorder: '#FCA5A5',

  info: '#1E40AF',
  infoBg: '#DBEAFE',
  infoBorder: '#93C5FD',

  // Handoff status badge tones (use with statusTone helpers below)
  draftBg: '#F1F5F9',
  draftText: '#52606D',
  sharedBg: '#FEF3C7',
  sharedText: '#B45309',
  sentBg: '#FEF3C7',
  sentText: '#B45309',
  ackedBg: '#D1FAE5',
  ackedText: '#065F46',
};

// Map handoff status string → badge colours
export const handoffBadge = {
  Draft:                    { bg: colors.draftBg,  text: colors.draftText },
  'Shared with Tenant':     { bg: colors.sharedBg, text: colors.sharedText },
  'Sent to Field Officer':  { bg: colors.sentBg,   text: colors.sentText },
  'Acknowledged by Agency': { bg: colors.ackedBg,  text: colors.ackedText },
};

export const shadow = {
  sm: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  md: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
};

export const card = {
  backgroundColor: '#FFFFFF',
  borderRadius: 12,
  borderWidth: 1,
  borderColor: '#E2E8F0',
  marginBottom: 12,
  shadowColor: '#0F172A',
  shadowOffset: { width: 0, height: 1 },
  shadowOpacity: 0.04,
  shadowRadius: 4,
  elevation: 2,
};

// Apply to all KES amounts, meter readings, unit numbers, and dates
export const tabularNums = { fontVariant: ['tabular-nums'] };

export const radius = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  full: 999,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
};
