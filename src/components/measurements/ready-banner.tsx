import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Colors } from '../../utils/colors';
import { Text } from '../text';

interface ReadyBannerProps {
  ready: boolean;
  title: string;
  sub?: string;
}

/** A green or amber dot with a line about whether measurements have recovered. Stateless. */
export function ReadyBanner({ ready, title, sub }: ReadyBannerProps) {
  return (
    <View style={styles.box}>
      <View style={[styles.dot, ready ? styles.dotReady : styles.dotWait]} />
      <View style={styles.text}>
        <Text
          style={[styles.title, !ready && styles.wait]}
          numberOfLines={1}
        >
          {title}
        </Text>
        {sub ? (
          <Text
            style={styles.sub}
            numberOfLines={2}
          >
            {sub}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: Colors.bg.primary,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dot: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
  dotReady: { backgroundColor: Colors.type.desirable },
  dotWait: { backgroundColor: Colors.type.neutral },
  text: { flex: 1, minWidth: 0, gap: 1 },
  title: { color: Colors.text.primary, fontSize: 14, fontWeight: '700' },
  wait: { color: Colors.type.neutral },
  sub: { color: Colors.text.muted, fontSize: 12, lineHeight: 16 },
});
