import React from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '../../../components/button';
import { ColumnFlow } from '../../../components/column-flow';
import { OptionCard } from '../../../components/parts/option-card';
import { Text } from '../../../components/text';
import { PART_TEXT } from '../../../utils/part-styles';

interface CalmPageProps {
  onClose: () => void;
}

const open = (url: string) => () => {
  Linking.openURL(url).catch(() => undefined);
};

/** After "This is too much": out of the exercise, back to the room, and who to turn to. */
export function CalmPage({ onClose }: CalmPageProps) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.page, { paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }]}>
      <ScrollView
        style={styles.fill}
        contentContainerStyle={styles.content}
      >
        <Text style={styles.title}>You stopped. Good call.</Text>
        <Text style={styles.text}>
          Your parts can wait. Feel your feet on the floor. Look around and name five things you can see.
        </Text>
        <ColumnFlow gap={12}>
          <OptionCard
            icon="water"
            label="Drink some water, or step outside"
            hint="No need to come back to this today"
          />
          <OptionCard
            icon="people"
            label="Talk to someone"
            hint="A friend, or a therapist who knows IFS. Tap for ifs-institute.com"
            onPress={open('https://ifs-institute.com/practitioners')}
          />
          <OptionCard
            icon="call"
            label="In crisis?"
            hint="Tap for findahelpline.com, which lists free lines in your country"
            onPress={open('https://findahelpline.com')}
          />
        </ColumnFlow>
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: 12 + insets.bottom }]}>
        <Button
          variant="primary"
          onPress={onClose}
        >
          I’m okay, close this
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#142422' },
  fill: { flex: 1 },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: 20, paddingTop: 28, gap: 12 },
  title: { color: '#fff', fontSize: 25, lineHeight: 31, fontWeight: '700' },
  text: { color: PART_TEXT, fontSize: 16, lineHeight: 24, marginBottom: 6 },
  foot: { width: '100%', maxWidth: 600, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 12 },
});
