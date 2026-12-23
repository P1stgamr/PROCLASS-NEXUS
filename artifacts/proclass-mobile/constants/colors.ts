const darkPalette = {
  // Legacy aliases
  text: '#f8fafc',
  tint: '#7c3aed',

  // Core surfaces synced from the TaskMint Pro web app (index.css)
  background: '#080809',
  foreground: '#f8fafc',

  // Cards / elevated surfaces
  card: '#0f0f11',
  cardElevated: '#17171a',
  cardForeground: '#f8fafc',

  // Primary & Secondary brand colors
  primary: '#7c3aed',
  primarySoft: 'rgba(124, 58, 237, 0.16)',
  primaryBorder: 'rgba(124, 58, 237, 0.34)',
  primaryForeground: '#f8fafc',

  secondary: '#3b82f6',
  secondarySoft: 'rgba(59, 130, 246, 0.16)',
  secondaryForeground: '#f8fafc',

  // Muted / subdued elements
  muted: '#1f1f23',
  mutedForeground: '#77777f',

  // Accent highlights
  accent: '#4f46e5',
  accentForeground: '#f8fafc',

  // Semantic accents
  gold: '#f59e0b',
  goldSoft: 'rgba(245, 158, 11, 0.16)',
  goldBorder: 'rgba(245, 158, 11, 0.3)',
  success: '#22c55e',
  successSoft: 'rgba(34, 197, 94, 0.16)',
  successBorder: 'rgba(34, 197, 94, 0.3)',
  streak: '#f97316',
  streakSoft: 'rgba(249, 115, 22, 0.16)',

  // Destructive actions
  destructive: '#ef4444',
  destructiveSoft: 'rgba(239, 68, 68, 0.16)',
  destructiveForeground: '#f8fafc',

  // Borders and inputs
  border: '#1f1f23',
  borderSubtle: 'rgba(255, 255, 255, 0.08)',
  input: '#1f1f23',
  surfaceGlass: 'rgba(255, 255, 255, 0.045)',
};

const colors = {
  light: darkPalette,
  dark: darkPalette,
  radius: 14,
};

export default colors;
