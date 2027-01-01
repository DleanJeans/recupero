import AsyncStorage from '@react-native-async-storage/async-storage';
import { v4 as uuidv4 } from 'uuid';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { ContactKind, ContactTimer, Person, PersonContact, PersonGroup, PersonTie } from '../types/person';
import { applyHousehold } from '../utils/household-utils';
import { ME_ID, withSharedFeeling } from '../utils/people-map-utils';
import { CONTACT_AMOUNTS, DEFAULT_NUDGE_DAYS } from '../utils/people-utils';
import { useNeedsStore } from './needs-store';

const MAX_CONTACTS = 3000;

export type PersonDraft = Omit<Person, 'id' | 'createdAt'>;
export type TieDraft = Omit<PersonTie, 'id' | 'createdAt'>;
export type GroupDraft = Omit<PersonGroup, 'id' | 'createdAt'>;

export const EMPTY_PERSON: PersonDraft = {
  name: '',
  emoji: '🧑',
  nicknames: '',
  phone: '',
  birthday: '',
  address: '',
  preferences: '',
  nudgeDays: DEFAULT_NUDGE_DAYS,
};

interface PeopleStore {
  people: Person[];
  /**
   * Your own profile: empty until you save it, then one person with the id "me". Kept out of `people`, so you are
   * never someone to get in touch with. A list, so it syncs as a record of its own.
   */
  selfProfile: Person[];
  saveSelf: (draft: PersonDraft) => void;
  contacts: PersonContact[];
  /** The contact timer that is running, if any. Only one at a time. */
  contactTimer?: ContactTimer;
  startContactTimer: (personId: string, kind: ContactKind, startTs?: number) => void;
  clearContactTimer: () => void;
  /** Chat notifications up to this time were already turned into contacts. */
  chatSyncedTs: number;
  setChatSyncedTs: (ts: number) => void;
  addPerson: (draft: PersonDraft) => string | undefined;
  updatePerson: (personId: string, draft: PersonDraft) => void;
  removePerson: (personId: string) => void;
  /** Sets who lives at a saved place and who doesn't ("me" is you). Anyone not in the map is left alone. */
  setHousehold: (placeId: string, lives: ReadonlyMap<string, boolean>) => void;
  /** Records a contact and tops up the Social need by how much that kind of contact counts. */
  logContact: (
    personId: string,
    kind: ContactKind,
    ts?: number,
    source?: PersonContact['source'],
    startTs?: number,
  ) => void;
  removeContact: (contactId: string) => void;
  /** Lines between people on the people map (and between you and them). */
  ties: PersonTie[];
  addTie: (draft: TieDraft) => string;
  updateTie: (tieId: string, draft: TieDraft) => void;
  removeTie: (tieId: string) => void;
  /** Families and friend circles. */
  groups: PersonGroup[];
  addGroup: (draft: GroupDraft) => string;
  updateGroup: (groupId: string, draft: Partial<GroupDraft>) => void;
  removeGroup: (groupId: string) => void;
  /** Adds the person to the group, or takes them out. */
  toggleGroupMember: (groupId: string, personId: string) => void;
}

export const usePeopleStore = create<PeopleStore>()(
  persist(
    set => ({
      people: [],
      selfProfile: [],
      saveSelf: draft =>
        set(state => ({
          selfProfile: [
            { ...draft, name: draft.name.trim(), id: ME_ID, createdAt: state.selfProfile[0]?.createdAt ?? Date.now() },
          ],
        })),
      contacts: [],
      contactTimer: undefined,
      startContactTimer: (personId, kind, startTs = Date.now()) => set({ contactTimer: { personId, kind, startTs } }),
      clearContactTimer: () => set({ contactTimer: undefined }),
      chatSyncedTs: Date.now(),
      setChatSyncedTs: chatSyncedTs => set({ chatSyncedTs }),
      addPerson: draft => {
        if (!draft.name.trim()) return undefined;
        const id = uuidv4();
        set(state => ({ people: [...state.people, { ...draft, name: draft.name.trim(), id, createdAt: Date.now() }] }));
        return id;
      },
      updatePerson: (personId, draft) =>
        set(state => ({
          people: state.people.map(person =>
            person.id === personId ? { ...person, ...draft, name: draft.name.trim() || person.name } : person,
          ),
        })),
      setHousehold: (placeId, lives) =>
        set(state => {
          // You may not have saved a profile yet
          const noSelf = state.selfProfile.length === 0 && lives.get(ME_ID);
          const self = noSelf ? [{ ...EMPTY_PERSON, id: ME_ID, createdAt: Date.now() }] : state.selfProfile;
          return {
            people: applyHousehold(state.people, placeId, lives),
            selfProfile: applyHousehold(self, placeId, lives),
          };
        }),
      removePerson: personId =>
        set(state => ({
          people: state.people.filter(person => person.id !== personId),
          contacts: state.contacts.filter(contact => contact.personId !== personId),
          ties: state.ties.filter(tie => tie.aId !== personId && tie.bId !== personId),
          groups: state.groups.map(group =>
            group.memberIds.includes(personId)
              ? { ...group, memberIds: group.memberIds.filter(id => id !== personId) }
              : group,
          ),
        })),
      logContact: (personId, kind, ts = Date.now(), source = 'manual', startTs) => {
        set(state => ({
          contacts: [
            ...state.contacts,
            { id: uuidv4(), personId, ts, kind, source, ...(startTs != null ? { startTs } : {}) },
          ].slice(-MAX_CONTACTS),
        }));
        useNeedsStore.getState().updateLevel('social', CONTACT_AMOUNTS[kind], ts);
      },
      removeContact: contactId =>
        set(state => ({ contacts: state.contacts.filter(contact => contact.id !== contactId) })),
      ties: [],
      addTie: draft => {
        const id = uuidv4();
        set(state => {
          const tie = { ...draft, id, createdAt: Date.now() };
          return { ties: withSharedFeeling([...state.ties, tie], tie) };
        });
        return id;
      },
      updateTie: (tieId, draft) =>
        set(state => {
          const ties = state.ties.map(tie => (tie.id === tieId ? { ...tie, ...draft } : tie));
          const saved = ties.find(tie => tie.id === tieId);
          return { ties: saved ? withSharedFeeling(ties, saved) : ties };
        }),
      removeTie: tieId => set(state => ({ ties: state.ties.filter(tie => tie.id !== tieId) })),
      groups: [],
      addGroup: draft => {
        const id = uuidv4();
        // Only one group can be your own family
        const notMine = (group: PersonGroup) => (draft.mine && group.mine ? { ...group, mine: false } : group);
        set(state => ({
          groups: [...state.groups.map(notMine), { ...draft, name: draft.name.trim(), id, createdAt: Date.now() }],
        }));
        return id;
      },
      updateGroup: (groupId, draft) =>
        set(state => ({
          groups: state.groups.map(group => {
            const name = (draft.name ?? group.name).trim() || group.name;
            if (group.id === groupId) return { ...group, ...draft, name };
            return draft.mine && group.mine ? { ...group, mine: false } : group;
          }),
        })),
      removeGroup: groupId => set(state => ({ groups: state.groups.filter(group => group.id !== groupId) })),
      toggleGroupMember: (groupId, personId) =>
        set(state => ({
          groups: state.groups.map(group =>
            group.id !== groupId
              ? group
              : {
                  ...group,
                  memberIds: group.memberIds.includes(personId)
                    ? group.memberIds.filter(id => id !== personId)
                    : [...group.memberIds, personId],
                },
          ),
        })),
    }),
    {
      name: 'recupero-people',
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
