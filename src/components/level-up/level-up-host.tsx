import React, { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useAwayStore } from '../../store/away-store';
import { useBehaviorStore } from '../../store/behavior-store';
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
  const awayOpen = useAwayStore(s => s.open);
  const behaviors = useBehaviorStore(s => s.behaviors);
  const [active, setActive] = useState(AppState.currentState === 'active');

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => setActive(state === 'active'));
    return () => subscription.remove();
  }, []);

  const event = preview ?? (active && !awayOpen ? queue[0] : undefined);
  const behavior = event ? behaviors.find(b => b.id === event.behaviorId) : undefined;
  const visible = Boolean(event && behavior);

  useEffect(() => {
    setShowing(visible);
  }, [setShowing, visible]);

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
