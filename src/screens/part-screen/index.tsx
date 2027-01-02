import { Ionicons } from '@expo/vector-icons';
import { type RouteProp, useNavigation, useRoute } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../components/button';
import { CueScreenHeader } from '../../components/cues/cue-screen-header';
import { PartAskSheet } from '../../components/parts/part-ask-sheet';
import { PartDetail } from '../../components/parts/part-detail';
import { PartsHidden } from '../../components/parts/parts-hidden';
import { SafeAreaView } from '../../components/safe-area-view';
import { Text } from '../../components/text';
import { WideContainer } from '../../components/wide-container';
import { usePartMeeting } from '../../hooks/use-part-meeting';
import { usePartsStore } from '../../store/parts-store';
import { useSettingsStore } from '../../store/settings-store';
import type { RootStackParamList } from '../../types/navigation';
import type { PartQuestion } from '../../types/part';
import { Colors } from '../../utils/colors';

/** One part's page. */
export function PartScreen() {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { partId } = useRoute<RouteProp<RootStackParamList, 'Part'>>().params;
  const hidden = useSettingsStore(state => state.hidePrivate);
  const part = usePartsStore(state => state.parts.find(one => one.id === partId));
  const { meet } = usePartMeeting();
  const [asking, setAsking] = useState<PartQuestion>();
  if (hidden) return <PartsHidden />;

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'left', 'right']}
    >
      <CueScreenHeader
        title=""
        right={
          part ? (
            <Button
              variant="icon"
              onPress={() => navigation.navigate('PartForm', { partId })}
              accessibilityLabel="Edit"
            >
              <Ionicons
                name="create-outline"
                size={23}
                color={Colors.text.secondary}
              />
            </Button>
          ) : undefined
        }
        showBalance={false}
      />
      {part ? (
        <>
          <ScrollView
            style={styles.fill}
            contentContainerStyle={[styles.content, { paddingBottom: part.role === 'exile' ? 24 + insets.bottom : 16 }]}
          >
            <WideContainer>
              <PartDetail
                part={part}
                onOpenPart={id => navigation.push('Part', { partId: id })}
                onAsk={setAsking}
              />
            </WideContainer>
          </ScrollView>
          {part.role === 'exile' ? null : (
            <View style={[styles.foot, { paddingBottom: 12 + insets.bottom }]}>
              <Button
                variant="primary"
                style={styles.sit}
                onPress={() => meet(partId)}
              >
                Sit with it again
              </Button>
            </View>
          )}
        </>
      ) : (
        <Text style={styles.gone}>This part isn’t on your map any more.</Text>
      )}
      {asking ? (
        <PartAskSheet
          partId={partId}
          question={asking}
          onClose={() => setAsking(undefined)}
        />
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  fill: { flex: 1 },
  content: { paddingHorizontal: 16 },
  foot: { paddingHorizontal: 16, paddingTop: 12 },
  sit: { width: '100%', maxWidth: 560, alignSelf: 'center' },
  gone: { color: Colors.text.light, fontSize: 15, padding: 20 },
});
