import { readFileSync } from 'node:fs';
import type { PersonTie } from '../src/types/person';
import { pickOnEnter, RELATION_ROWS, type SearchPerson } from '../src/utils/add-ties-utils';
import { layoutFamily, withSharedParents } from '../src/utils/family-layout';
import { ME_ID, RELATION_CHOICES } from '../src/utils/people-map-utils';

const people: SearchPerson[] = ['Anh', 'An', 'Bao'].map(name => ({ id: name, name, emoji: '🧑' }));

describe('the wide Add ties screen', () => {
  it('shows every relation once in its generation rows', () => {
    expect(RELATION_ROWS.flatMap(row => row.relations).sort()).toEqual([...RELATION_CHOICES].sort());
  });

  it('takes the named person on Enter, else the first hit, else nobody', () => {
    expect(pickOnEnter(people, 'an')?.id).toBe('An');
    expect(pickOnEnter(people, 'ba')?.id).toBe('Bao');
    expect(pickOnEnter(people, 'Zed')).toBeUndefined();
    expect(pickOnEnter(people, ' ')).toBeUndefined();
  });

  it('keeps Done beside Save in landscape, and in the top bar only in portrait', () => {
    const screen = readFileSync('src/components/people/add-ties-screen.tsx', 'utf8');
    expect(screen).toContain('const doneInFooter = landscape || !!panel;');
    expect(screen.match(/\{footerButtons\}/g)).toHaveLength(2);
    expect(screen.match(/rightContent=\{topDone\}/g)).toHaveLength(1);
  });

  it('leaves out its own tree beside the Map, which is already there', () => {
    const screen = readFileSync('src/components/people/add-ties-screen.tsx', 'utf8');
    expect(screen).toContain('useSideBySide(COLUMNS_MIN_WIDTH) && !panel;');
    expect(screen.match(/<AddTiesTree/g)).toHaveLength(1);
  });
});

describe('a parent’s brother on the family tree', () => {
  let n = 0;
  const tie = (aId: string, kind: PersonTie['kind'], bId: string): PersonTie => ({
    id: `t${n++}`,
    aId,
    bId,
    kind,
    feeling: 1,
    strength: 2,
    createdAt: n,
  });
  const family = [
    tie('mom', 'parent', ME_ID),
    tie('dad', 'parent', ME_ID),
    tie('ong', 'parent', 'dad'),
    tie('ba', 'parent', 'dad'),
    tie('chau', 'parent', 'trang'),
  ];
  const ids = [ME_ID, 'mom', 'dad', 'ong', 'ba', 'chau', 'trang'];
  const rows = (ties: PersonTie[]) => {
    const spots = layoutFamily(ids, ties, ME_ID);
    return (id: string) => spots.get(id)?.row;
  };

  it('sits beside them and hangs from their parents', () => {
    const row = rows([...family, tie('chau', 'sibling', 'dad')]);
    expect(row('chau')).toBe(row('dad'));
    expect(row('trang')).toBe(row(ME_ID));
    const shared = withSharedParents([...family, tie('chau', 'sibling', 'dad')]);
    expect(shared.filter(t => t.kind === 'parent' && t.bId === 'chau').map(t => t.aId)).toEqual(['ong', 'ba']);
  });

  it('is moved there by a sibling tie even when an aunt or uncle tie came first', () => {
    const row = rows([...family, tie('chau', 'aunt-uncle', 'dad'), tie('chau', 'sibling', 'dad')]);
    expect(row('chau')).toBe(row('dad'));
  });
});
