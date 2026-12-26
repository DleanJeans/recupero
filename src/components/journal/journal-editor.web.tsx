import React, { useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { useJournalEditorBridge } from '../../hooks/use-journal-editor-bridge';
import { createJournalEditor, type JournalEditor as Editor } from '../../journal-editor/core';
import type { JournalEditorCommand } from '../../journal-editor/messages';
import type { JournalEditorProps } from './journal-editor.types';

/** The journal's editor on the web: the same editor as the phone's, straight on the page. */
export function JournalEditor({ date, refs, places, onEvent, ref }: JournalEditorProps) {
  const box = useRef<View>(null);
  const editor = useRef<Editor | null>(null);
  /** Commands from while the editor is being made: it says it's ready before it is returned. */
  const waiting = useRef<JournalEditorCommand[]>([]);
  const post = useCallback((command: JournalEditorCommand) => {
    if (editor.current) editor.current.run(command);
    else waiting.current.push(command);
  }, []);
  const receive = useJournalEditorBridge(date, refs, places, post, onEvent);
  const latestReceive = useRef(receive);
  latestReceive.current = receive;
  useImperativeHandle(ref, () => ({ run: post }), [post]);

  useEffect(() => {
    const made = createJournalEditor(box.current as unknown as HTMLElement, event => latestReceive.current(event));
    editor.current = made;
    for (const command of waiting.current.splice(0)) made.run(command);
    return () => {
      made.destroy();
      editor.current = null;
    };
  }, []);

  return (
    <View
      ref={box}
      style={styles.box}
    />
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, minHeight: 0 },
});
