// Arena palette: deep navy, chalk white, and one electric lime for "this is the good part".
export const colors = {
  ground: '#0C1424',
  surface: '#141F36',
  raised: '#1B2A47',
  line: '#27395C',
  chalk: '#F3F7FC',
  muted: '#8DA2C2',
  faint: '#5B7094',
  volt: '#C7F54A',
  voltDim: '#8FB032',
  voltInk: '#12200A',
  sky: '#59C7FF',
  amber: '#FFB547',
  coral: '#FF7A7A',
};

// Position chips cycle through these so a list is easy to scan.
export const positionPalette = ['#59C7FF', '#C7F54A', '#FFB547', '#B49CFF', '#FF8FB1', '#5EE0B6', '#FFD36B', '#7FA8FF', '#FF9E6B'];

export const fonts = {
  display: 'BarlowCondensed_700Bold',
  displaySemi: 'BarlowCondensed_600SemiBold',
  body: 'Barlow_400Regular',
  bodyMedium: 'Barlow_500Medium',
  bodySemi: 'Barlow_600SemiBold',
};

export const radius = { sm: 8, md: 14, lg: 22, pill: 999 };

export const spreadStyle = {
  locked: { label: 'Locked in', color: colors.volt, hint: 'Sources agree' },
  mixed: { label: 'Some debate', color: colors.sky, hint: 'Sources differ a little' },
  wild: { label: 'Wild card', color: colors.amber, hint: 'Sources disagree a lot' },
  solo: { label: 'One voice', color: colors.faint, hint: 'Only one source ranks him' },
} as const;
