import { Settings } from 'react-native';
import { create } from 'zustand';

/** Test branch only (REC-197): launch arguments stand in for the owner's signed-in account arriving late. */
export const useReproStore = create<{ owner: boolean }>(() => ({ owner: false }));
const delay = Settings.get('reproOwner');
if (process.env.EXPO_PUBLIC_REPRO === '1' && delay != null) {
  setTimeout(() => useReproStore.setState({ owner: true }), Number(delay));
}
