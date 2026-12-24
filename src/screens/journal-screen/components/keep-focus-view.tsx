import React from 'react';
import { Platform, View, type ViewProps } from 'react-native';

/** Web: a click on a button moves the focus to it, so stop that and the page keeps its caret. The phone needs nothing. */
const KEEP_FOCUS =
  Platform.OS === 'web'
    ? ({ onMouseDown: (event: { preventDefault: () => void }) => event.preventDefault() } as object)
    : null;

/** Holds buttons used while writing, such as the toolbar and the "@" list. */
export function KeepFocusView(props: ViewProps) {
  return (
    <View
      {...props}
      {...KEEP_FOCUS}
    />
  );
}
