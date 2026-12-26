import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { useJournal } from '../../../hooks/use-journal';
import { useJournalNameOf } from '../../../hooks/use-journal-name-of';
import type { DashboardWidget } from '../../../types/dashboard';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { plainJournalLine } from '../../../utils/journal-text-utils';
import { Text } from '../../text';
import { WidgetHint } from '../widget-hint';
import { widgetStyles } from '../widget-styles';
import { WidgetTitle } from '../widget-title';

/** The start of today's journal page. Hides its text together with private behaviors. */
export function JournalWidget({ widget }: { widget: DashboardWidget }) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const { page, words, goal, hidden } = useJournal();
  const nameOf = useJournalNameOf();
  if (hidden) {
    return (
      <>
        <WidgetTitle
          icon="📓"
          title="Journal"
        />
        <WidgetHint>Hidden with private behaviors.</WidgetHint>
      </>
    );
  }
  const text = (page?.text ?? '')
    .split('\n')
    .map(line => plainJournalLine(line, nameOf))
    .filter(line => line.trim())
    .join('\n');
  return (
    <Pressable
      style={widgetStyles.fill}
      onPress={() => navigation.navigate('Journal')}
      accessibilityRole="button"
      accessibilityLabel={`Journal, ${words} of ${goal} words`}
    >
      <WidgetTitle
        icon="📓"
        title="Journal"
        right={words > 0 ? `${words} / ${goal}` : undefined}
      />
      {text ? (
        <Text
          style={styles.text}
          numberOfLines={widget.size === 'large' ? 10 : 3}
        >
          {text}
        </Text>
      ) : (
        <WidgetHint>Write today's page.</WidgetHint>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  text: { color: Colors.text.secondary, fontSize: 14, lineHeight: 20, marginTop: 8 },
});
