import { FontAwesome6 } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '../../../components/text';
import { getSocialApp, type SocialRowApp } from '../../../utils/social-name-utils';

/** An app's logo, or its first letter for one the icon set doesn't have. */
export function SocialIcon({ app, size = 20 }: { app: SocialRowApp; size?: number }) {
  const { icon, color, label } = getSocialApp(app);
  if (icon) {
    return (
      <FontAwesome6
        name={icon}
        size={size}
        color={color}
        // Brand logos and the solid glyphs are separate fonts
        {...(app === 'nickname' ? { solid: true } : { brand: true })}
      />
    );
  }
  return (
    <View style={[styles.letterBox, { width: size, height: size, backgroundColor: color }]}>
      <Text style={[styles.letter, { fontSize: size * 0.65, lineHeight: size }]}>{label[0]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  letterBox: { borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
  letter: { color: '#fff', fontWeight: '800' },
});
