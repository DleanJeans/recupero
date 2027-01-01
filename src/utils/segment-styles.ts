import { StyleSheet } from 'react-native';

/**
 * How wide the buttons of a segmented row are. `fill` shares the whole row equally. A fitted row, used on landscape
 * screens so the buttons don't stretch across a wide window (REC-167), is only as wide as its labels.
 */
export const segmentStyles = StyleSheet.create({
  fill: { flex: 1 },
  fitRow: { alignSelf: 'flex-start', maxWidth: '100%' },
  fitItem: { flexShrink: 1, minWidth: 104, paddingHorizontal: 16 },
  fitSmallItem: { minWidth: 84 },
});
