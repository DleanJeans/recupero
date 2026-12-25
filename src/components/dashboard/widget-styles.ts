import { StyleSheet } from 'react-native';
import { Colors } from '../../utils/colors';

/** Shared by the dashboard widgets. */
export const widgetStyles = StyleSheet.create({
  fill: { flex: 1 },
  rows: { flex: 1, justifyContent: 'space-evenly' },
  bottomBar: { marginTop: 6 },
  sub: { color: Colors.text.muted, fontSize: 12 },
});
