export const Colors = {
  transparent: 'trasparent',

  // Segments of the metadata bar on log cards, in field order
  metadataBar: ['#5ab0ff', '#f2b84b', '#7bd88f', '#c792ea', '#f78c6c', '#89ddff'],

  bg: {
    primary: '#121212',
    card: '#1e1e1e',
    input: '#2a2a2a',
    elevated: '#333',
    black: '#000',
    dark: '#111',
    darker: '#191919',
  },

  text: {
    primary: '#fff',
    secondary: '#ccc',
    muted: '#888',
    faint: '#666',
    dim: '#555',
    light: '#aaa',
    lightest: '#D8D8D8',
    white: '#EFEFEF',
  },

  border: {
    default: '#333',
    light: '#555',
    dim: '#444',
    dark: '#4a4a4a',
  },

  cooldown: {
    green: '#4CAF50',
    yellow: '#F9A825',
    red: '#D32F2F',
  },

  status: {
    danger: '#943030',
    dangerLight: '#EF9A9A',
    success: '#2E7D32',
    successLight: '#A5D6A7',
    info: '#3a6ea5',
    error: '#3a1a1a',
  },

  // ── Behavior Types ──
  type: {
    undesirable: '#f87171',
    neutral: '#fbbf24',
    desirable: '#4ade80',
    category: '#f472b6',
  },

  // ── Type Button Backgrounds ──
  typeBtn: {
    undesirable: '#7f1d1d',
    neutral: '#1e3a5f',
    desirable: '#14532d',
    rest: '#2E7D32',
    limit: '#C62828',
  },

  // ── Type Button Text ──
  typeText: {
    undesirable: '#fca5a5',
    desirable: '#86efac',
  },

  // ── Daily Star Rating ──
  star: {
    filled: '#fbbf24',
    empty: '#3a3a3a',
  },

  // ── Cue Triggers ──
  cue: {
    location: '#5aa9f0',
    mood: '#b98cf0',
    body: '#f0936c',
    app: '#4fc9b0',
  },
  /** Mood heights 1 (low) to 5 (great): blue to grey to yellow, no red. */
  moodLevel: ['#7584ff', '#929dd6', '#8f8f8f', '#cdb06a', '#fbbf24'],
  energy: '#fbbf24',
  sleepStage: {
    deep: '#5b6cff',
    rem: '#b06cff',
    light: '#5ab0ff',
    awake: '#f2795a',
  },
  // ── Split Log button (white main part, light grey end segment) ──
  splitButton: {
    segment: '#e4e4e4',
    divider: '#c4c4c4',
  },

  // ── Reward shown inside a white button ──
  rewardOnLight: {
    positive: '#166534',
    positiveBg: 'rgba(22, 163, 74, 0.16)',
    penalty: '#b91c1c',
    penaltyBg: 'rgba(220, 38, 38, 0.14)',
  },
} as const;
