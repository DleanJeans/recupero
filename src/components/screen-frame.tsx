import { useNavigation, useRoute } from '@react-navigation/native';
import React, { useEffect, useRef } from 'react';
import { Animated, Dimensions, Easing, Platform, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '../utils/colors';
import { getSlideCloseStep } from '../utils/screen-close-utils';
import { screenFrameSlides } from '../utils/slide-up-screen-options';
import { BackButton } from './back-button';
import { SidebarMenuButton } from './sidebar/sidebar-menu-button';
import { Text } from './text';

interface ScreenFrameProps {
  title?: string;
  /** Replaces `title` with custom content (e.g. an icon and a title) beside the back button. */
  headerContent?: React.ReactNode;
  /** Shown at the right end of the top bar, e.g. a settings cog. */
  rightContent?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  /** False inside a Modal, which slides by itself. */
  slides?: boolean;
}

/**
 * Top bar (back button, title, optional right content) above full-screen content, for stack screens.
 * Content below it should pad its bottom by the safe-area inset (AGENTS.md rule 8).
 */
export function ScreenFrame({
  title,
  headerContent,
  rightContent,
  onClose,
  children,
  slides = true,
}: ScreenFrameProps) {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation();
  const selfSlides = slides && screenFrameSlides(Platform.OS);
  const slide = useRef(new Animated.Value(selfSlides ? Dimensions.get('window').height : 0)).current;
  const leaving = useRef(false);
  /** The page has slid away, so the next close goes through. */
  const slidAway = useRef(false);
  const route = useRoute();

  // The route uses animation 'none': the native slide is fixed at ~400 ms on Android, so slide here instead.
  useEffect(() => {
    if (!selfSlides) return;
    Animated.timing(slide, {
      toValue: 0,
      duration: SLIDE_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [slide, selfSlides]);

  useEffect(() => {
    if (!selfSlides) return;
    return navigation.addListener('beforeRemove', event => {
      const step = getSlideCloseStep({
        actionType: event.data.action.type,
        focused: navigation.isFocused(),
        leaving: leaving.current,
        slidAway: slidAway.current,
      });
      if (step === 'pass') return;
      event.preventDefault();
      if (step === 'ignore') return;
      leaving.current = true;
      Animated.timing(slide, {
        toValue: Dimensions.get('window').height,
        duration: SLIDE_MS,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(() => {
        slidAway.current = true;
        // `source`: close this page only, not whatever is on top by now
        navigation.dispatch({ ...event.data.action, source: route.key });
      });
    });
  }, [navigation, route.key, slide, selfSlides]);

  return (
    <Animated.View style={[styles.screen, { paddingTop: insets.top, transform: [{ translateY: slide }] }]}>
      <View style={styles.bar}>
        <BackButton onPress={onClose} />
        {headerContent ? (
          <View style={styles.headerContent}>{headerContent}</View>
        ) : title ? (
          <Text
            style={styles.title}
            numberOfLines={1}
          >
            {title}
          </Text>
        ) : (
          <View style={styles.spacer} />
        )}
        {rightContent}
        <SidebarMenuButton spot="end" />
      </View>
      {children}
    </Animated.View>
  );
}

/** Half of the old ~400 ms native slide. */
const SLIDE_MS = 200;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg.card },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, height: 48 },
  headerContent: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  spacer: { flex: 1 },
  title: { flex: 1, color: Colors.text.primary, fontSize: 17, fontWeight: '700' },
});
