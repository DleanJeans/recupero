import React from 'react';
import { StyleSheet, View } from 'react-native';
import { DoInsteadChips } from '../../../components/cravings/do-instead-chips';
import { CueSectionLabel } from '../../../components/cues/cue-section-label';
import { HealthBars } from '../../../components/health/health-bars';
import { NeedsPanel } from '../../../components/needs/needs-panel';
import { Text } from '../../../components/text';
import type { CopingUrgeItem } from '../../../hooks/use-coping-urges';
import { useNeedLevels } from '../../../hooks/use-need-levels';
import { useHealthBarsStore } from '../../../store/health-bars-store';
import { useSettingsStore } from '../../../store/settings-store';
import type { BehaviorEntry } from '../../../types/behavior';
import { Colors } from '../../../utils/colors';
import { getDoInsteadBehaviors } from '../../../utils/urge-utils';

interface UrgesByNeedProps {
  items: CopingUrgeItem[];
  behaviors: BehaviorEntry[];
  renderUrge: (item: CopingUrgeItem, showCopesFor?: boolean) => React.ReactNode;
  onDo: (behaviorId: string) => void;
}

/** Urges grouped under the need they cope for, with what fills that need as "Do instead" chips. */
export function UrgesByNeed({ items, behaviors, renderUrge, onDo }: UrgesByNeedProps) {
  const { needs, now } = useNeedLevels();
  const healthOn = useHealthBarsStore(state => state.enabled);
  const hidePrivate = useSettingsStore(state => state.hidePrivate);
  const urgeIds = new Set(items.map(item => item.urge.behaviorId));
  // Needs in their current level order (lowest first), only those that have urges linked to them.
  const groups = needs
    .filter(need => items.some(item => item.urge.copesFor === need.id))
    .sort((a, b) => (a.level ?? 100) - (b.level ?? 100))
    .map(need => ({ need, urges: items.filter(item => item.urge.copesFor === need.id) }));
  const linkedNeedIds = groups.map(group => group.need.id);
  const other = items.filter(item => !item.urge.copesFor || !linkedNeedIds.includes(item.urge.copesFor));

  return (
    <>
      {healthOn && groups.length > 0 && (
        <View style={styles.card}>
          <HealthBars />
        </View>
      )}
      {groups.length === 0 && (
        <Text style={styles.empty}>Long-press an urge and pick the need it copes for to group it here.</Text>
      )}
      {groups.map(({ need, urges }) => {
        const instead = getDoInsteadBehaviors(need.config, need.source, behaviors, urgeIds, hidePrivate, now);
        return (
          <View
            key={need.id}
            style={styles.card}
          >
            <NeedsPanel onlyIds={[need.id]} />
            <Text
              style={styles.feeds}
              numberOfLines={1}
            >
              Feeds these urges
            </Text>
            {urges.map(item => renderUrge(item, false))}
            <DoInsteadChips
              behaviors={instead}
              onDo={onDo}
            />
          </View>
        );
      })}
      {other.length > 0 && (
        <View style={styles.section}>
          <CueSectionLabel>Other urges</CueSectionLabel>
          <View style={styles.card}>{other.map(item => renderUrge(item))}</View>
        </View>
      )}
      <NeedsPanel
        title={groups.length ? 'Other needs' : 'Needs'}
        excludeIds={linkedNeedIds}
      />
    </>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  empty: { color: Colors.text.faint, fontSize: 13, lineHeight: 19, paddingHorizontal: 4 },
  card: {
    backgroundColor: Colors.bg.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border.default,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  feeds: {
    color: Colors.text.faint,
    fontSize: 10.5,
    fontWeight: '700',
    letterSpacing: 0.7,
    textTransform: 'uppercase',
    marginLeft: 30,
    marginTop: 2,
  },
});
