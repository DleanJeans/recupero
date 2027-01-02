import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { usePartsStore } from '../store/parts-store';
import type { RootStackParamList } from '../types/navigation';

/** Opens the guided questions: for a new part, for one on the map, or where a paused meeting stopped. */
export function usePartMeeting() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const startMeeting = usePartsStore(state => state.startMeeting);
  return {
    meet: (partId?: string) => navigation.navigate('PartMeet', { draftId: startMeeting(partId) }),
    resume: (draftId: string) => navigation.navigate('PartMeet', { draftId }),
  };
}
