/**
 * "Nakshi night": river-teal cloth, marigold thread, cream paper.
 * Every surface keeps the teal undertone so nothing falls back to grey.
 */
const darkPalette = {
  // Legacy aliases
  text: '#FBF3E1',
  tint: '#FFBF3F',

  // Cloth
  background: '#0A2125',
  foreground: '#FBF3E1',

  // Raised cloth
  card: '#12333A',
  cardElevated: '#1A434B',
  cardForeground: '#FBF3E1',

  // Marigold thread: the one loud colour
  primary: '#FFBF3F',
  primaryEdge: '#D08F1B',
  primarySoft: 'rgba(255, 191, 63, 0.15)',
  primaryBorder: 'rgba(255, 191, 63, 0.5)',
  primaryForeground: '#1B2414',

  // Jade thread: links and secondary information
  secondary: '#86DFC6',
  secondarySoft: 'rgba(134, 223, 198, 0.15)',
  secondaryForeground: '#0A2125',

  // Muted / subdued elements
  muted: '#1D444B',
  mutedForeground: '#B1C6C2',

  // Coral thread
  accent: '#FF9770',
  accentSoft: 'rgba(255, 151, 112, 0.16)',
  accentForeground: '#2B130A',

  // Cream paper: selected states and covers
  paper: '#F8EACB',
  paperForeground: '#0F2A2E',

  // Semantic accents
  gold: '#FFD98A',
  goldSoft: 'rgba(255, 217, 138, 0.14)',
  goldBorder: 'rgba(255, 217, 138, 0.42)',
  success: '#7FE0A4',
  successSoft: 'rgba(127, 224, 164, 0.15)',
  successBorder: 'rgba(127, 224, 164, 0.4)',
  streak: '#FF9770',
  streakSoft: 'rgba(255, 151, 112, 0.16)',

  // Destructive actions
  destructive: '#FF8585',
  destructiveSoft: 'rgba(255, 133, 133, 0.15)',
  destructiveForeground: '#2B0A0E',

  // Borders, stitches and inputs
  border: '#28535B',
  borderSubtle: 'rgba(251, 243, 225, 0.17)',
  stitch: 'rgba(251, 243, 225, 0.34)',
  input: '#0C292E',
  surfaceGlass: 'rgba(251, 243, 225, 0.07)',
};

const colors = {
  light: darkPalette,
  dark: darkPalette,
  radius: 16,
};

export default colors;
