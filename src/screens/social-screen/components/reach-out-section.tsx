import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CueSectionLabel } from '../../../components/cues/cue-section-label';
import { Text } from '../../../components/text';
import { usePersonLabel } from '../../../hooks/use-person-labels';
import { usePeopleStore } from '../../../store/people-store';
import { useScreenUiStore } from '../../../store/screen-ui-store';
import type { RootStackParamList } from '../../../types/navigation';
import { Colors } from '../../../utils/colors';
import { getReachOutFilters } from '../../../utils/reach-out-filter-utils';
import type { PersonStatus } from '../../../utils/social-utils';
import { PersonRow } from './person-row';
import { ReachOutChips } from './reach-out-chips';

interface Props {
  statuses: PersonStatus[];
}

/** Who is due a message or call, narrowed to one side of the family or one group. */
export function ReachOutSection({ statuses }: Props) {
  const people = usePeopleStore(state => state.people);
  const ties = usePeopleStore(state => state.ties);
  const groups = usePeopleStore(state => state.groups);
  const labelOf = usePersonLabel();
  const selectedId = useScreenUiStore(state => state.reachOutFilter);
  const setFilter = useScreenUiStore(state => state.setReachOutFilter);
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  if (!statuses.length) return null;

  const filters = getReachOutFilters(people, ties, groups, labelOf);
  // The one picked may be gone since
  const selected = filters.find(filter => filter.id === selectedId);
  const within = (ids: ReadonlySet<string>) => statuses.filter(status => ids.has(status.person.id));
  const shown = selected ? within(selected.memberIds) : statuses;
  const chips = [
    { label: 'All', count: statuses.length },
    ...filters.map(filter => ({ id: filter.id, label: filter.label, count: within(filter.memberIds).length })),
  ];

  return (
    <View style={styles.section}>
      <CueSectionLabel>Reach out</CueSectionLabel>
      {filters.length > 0 && (
        <ReachOutChips
          chips={chips}
          selectedId={selected?.id}
          onSelect={setFilter}
        />
      )}
      {shown.map(status => (
        <PersonRow
          key={status.person.id}
          status={status}
          onOpen={() => navigation.navigate('Person', { personId: status.person.id })}
        />
      ))}
      {!shown.length && <Text style={styles.none}>No one here is due.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8 },
  none: { color: Colors.text.muted, fontSize: 13 },
});
