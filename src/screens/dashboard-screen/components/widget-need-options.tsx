import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useNeedLevels } from '../../../hooks/use-need-levels';
import { Colors } from '../../../utils/colors';
import { NEED_INFO } from '../../../utils/need-utils';
import { OptionRow } from './option-row';

interface WidgetNeedOptionsProps {
  /** Undefined = every need. */
  needIds?: string[];
  onChange: (needIds: string[] | undefined) => void;
}

/** Which needs the Needs widget looks at. At least one stays picked. */
export function WidgetNeedOptions({ needIds, onChange }: WidgetNeedOptionsProps) {
  const all = useNeedLevels().needs.map(need => need.id);
  const picked = all.filter(id => !needIds || needIds.includes(id));
  const toggle = (id: string) => {
    const next = all.filter(other => (other === id ? !picked.includes(id) : picked.includes(other)));
    if (next.length === 0) return;
    onChange(next.length === all.length ? undefined : next);
  };
  return (
    <View style={styles.box}>
      {all.map(id => (
        <OptionRow
          key={id}
          role="checkbox"
          icon={NEED_INFO[id].emoji}
          label={NEED_INFO[id].label}
          selected={picked.includes(id)}
          onPress={() => toggle(id)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: Colors.bg.input, borderRadius: 14, paddingHorizontal: 14 },
});
