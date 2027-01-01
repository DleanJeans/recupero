import React, { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useAwayStore } from '../../store/away-store';
import { useBehaviorStore } from '../../store/behavior-store';
import { isIdentityCardDue, useIdentityFillStore } from '../../store/identity-fill-store';
import { useLevelUpStore } from '../../store/level-up-store';
import { LevelUpDialog } from './level-up-dialog';

interface LevelUpHostProps {
  onOpenBehavior: (behaviorId: string) => void;
}

/** Shows queued level-ups one at a time, only while the app is in front and after "While you were away". */
export function LevelUpHost({ onOpenBehavior }: LevelUpHostProps) {
  const queue = useLevelUpStore(s => s.queue);
  const preview = useLevelUpStore(s => s.preview);
  const next = useLevelUpStore(s => s.next);
  const setShowing = useLevelUpStore(s => s.setShowing);
  const showing = useLevelUpStore(s => s.showing);
  // The identity bars a log filled play first; a dialog that is already open stays
  const cardFirst = useIdentityFillStore(isIdentityCardDue) && !showing;
  const awayOpen = useAwayStore(s => s.open);
  const behaviors = useBehaviorStore(s => s.behaviors);
  const [active, setActive] = useState(AppState.currentState === 'active');

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setActive(state === 'active'));
    return () => subscription.remove();
  }, []);

  const event = preview ?? (active && !awayOpen && !cardFirst ? queue[0] : undefined);
  const behavior = event ? behaviors.find(b => b.id === event.behaviorId) : undefined;
  const visible = Boolean(event && behavior);

  useEffect(() => {
    setShowing(visible);
    // The next one in the queue: closing the last set this to false while the dialog stays
  }, [setShowing, visible, event]);

  // A queued behavior that was deleted since: skip it.
  useEffect(() => {
    if (event && !behavior) next();
  }, [behavior, event, next]);

  if (!event || !behavior) return null;
  return (
    <LevelUpDialog
      key={`${preview ? 'preview' : 'real'}:${event.behaviorId}:${event.at}`}
      event={event}
      behavior={behavior}
      remaining={preview ? 0 : queue.length - 1}
      onNext={next}
      onOpen={() => {
        next();
        onOpenBehavior(event.behaviorId);
      }}
    />
  );
}
