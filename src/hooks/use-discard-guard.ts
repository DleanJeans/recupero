import { useNavigation, usePreventRemove } from '@react-navigation/native';
import { useCallback, useRef, useState } from 'react';
import { confirmDiscard, formSnapshot, getBrowserBackUndo, isBackAction } from '../utils/discard-guard-utils';

/**
 * Asks "Discard changes?" before the screen closes, however it is closed: header Back, Android's Back, the browser's
 * Back or the iPhone's swipe. Use this instead of a `beforeRemove` listener: iOS has already taken the screen away by
 * the time that one says no, so the form was gone while the app thought it was still open.
 *
 * Returns `leave`: call it right before closing the screen yourself (after Save or Delete), so nothing is asked.
 *
 * `closeForm` is for a form that sits inside a screen: pass it while the form is open, and going back closes the form
 * instead of the screen (asking only if something changed).
 */
export function useDiscardGuard(dirty: boolean, closeForm?: () => void): () => void {
  const navigation = useNavigation();
  const leaving = useRef(false);
  const [left, setLeft] = useState(false);

  usePreventRemove((dirty || closeForm != null) && !left, ({ data }) => {
    if (leaving.current) {
      navigation.dispatch(data.action);
      return;
    }
    const stay = getBrowserBackUndo();
    const go = () => {
      if (!closeForm || !isBackAction(data.action)) {
        navigation.dispatch(data.action);
        return;
      }
      stay();
      closeForm();
    };
    if (dirty) confirmDiscard(go, stay);
    else go();
  });

  return useCallback(() => {
    // The ref lets the close through in this same tick; the state frees the iPhone's swipe if the screen stays open
    leaving.current = true;
    setLeft(true);
  }, []);
}

/** Whether a form's values differ from the ones it opened with. */
export function useFormChanged(values: unknown): boolean {
  const now = formSnapshot(values);
  const [opened] = useState(now);
  return now !== opened;
}
