import { useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import React from 'react';
import type { RootStackParamList } from '../../types/navigation';
import { PersonProfile } from './components/person-profile';

type PersonRoute = NativeStackScreenProps<RootStackParamList, 'Person'>['route'];

/** One person's profile as its own screen. */
export function PersonScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { params } = useRoute<PersonRoute>();
  // A web link or reload can land here with nothing underneath
  const close = () => (navigation.canGoBack() ? navigation.goBack() : navigation.replace('Social'));
  return (
    <PersonProfile
      personId={params?.personId}
      chatName={params?.chatName}
      photo={params?.photo}
      missingId={params?.missingId}
      initialTab={params?.tab}
      onClose={close}
    />
  );
}
