import type { PersonTie, TieKind } from '../../src/types/person';
import { ME_ID } from '../../src/utils/people-map-utils';

/** Made-up families for the family tree's tests. Nobody here is real. */
export interface TestFamily {
  /** Everyone but you. */
  ids: string[];
  ties: PersonTie[];
}

/**
 * Builds a family from lines like:
 * `Bob + Eve > Tim, Zoe` (partners and their children), `Bob & Ann > Lea` (children together, not set as partners),
 * `Bob / Joy > Mo` (ex-partners and their children), `Tim ~ Mo` (step siblings), `Eve > Kai` (one parent), `Bob = Sam` (brother or sister), `Una ^ Tim` (aunt or uncle of).
 */
export function readFamily(text: string): TestFamily {
  const ids = new Set<string>();
  const ties: PersonTie[] = [];
  const person = (name: string) => {
    const id = name.trim() === 'You' ? ME_ID : name.trim();
    if (id !== ME_ID) ids.add(id);
    return id;
  };
  const add = (a: string, kind: TieKind, b: string) => {
    ties.push({ id: `t${ties.length}`, aId: a, bId: b, kind, feeling: 1, strength: 2, createdAt: ties.length });
  };
  for (const line of text.split('\n').filter(item => item.trim())) {
    const [left, right] = line.split('>');
    const pair = /[+&=^/~]/.exec(left)?.[0];
    const people = (pair ? left.split(pair) : [left]).map(person);
    if (pair === '+') for (let i = 1; i < people.length; i++) add(people[i - 1], 'partner', people[i]);
    if (pair === '/') add(people[0], 'ex-partner', people[1]);
    if (pair === '~') add(people[0], 'step-sibling', people[1]);
    if (pair === '=') for (let i = 1; i < people.length; i++) add(people[i - 1], 'sibling', people[i]);
    if (pair === '^') add(people[0], 'aunt-uncle', people[1]);
    for (const kid of right?.split(',').map(person) ?? []) for (const parent of people) add(parent, 'parent', kid);
  }
  return { ids: [...ids], ties };
}

/**
 * The shape from the request: two brothers of your mom and one of your dad, both sets of grandparents. The uncle
 * added last used to land on your dad's side.
 */
export const TWO_SIDES = readFamily(`
  Mom + Dad > You, Ben
  Opa Max + Oma Lena > Uncle Kim, Mom
  Opa Finn + Oma Ruth > Dad, Uncle Joe
  Uncle Joe > Tara, Tom
  Opa Max & Oma Lena > Uncle Hal
`);

/** Five generations and about 60 people, with most shapes a real family has. */
export const BIG_FAMILY = readFamily(`
  Mom + Dad > Ada, You, Ben
  You + Sam > Mia, Leo
  Ada + Hugo > Nils, Ella, Otto
  Gus + Ivy > Hugo, Jana
  Omar + Nour > Sam, Rami, Lina
  Rami + Dana > Zaid
  Great Abe + Great Bea > Opa Max, Aunt Cleo, Uncle Dov
  Uncle Dov + Fern > Gil, Hope
  Hope + Ravi > Asha
  Opa Max + Oma Lena > Uncle Kim, Mom, Uncle Hal, Aunt Joy
  Opa Max + Rosa > Uncle Pio
  Aunt Joy + Karl > Lars, Maja, Finn Jr
  Aunt Joy & Milo > Nina
  Uncle Hal + Pia > Quin
  Uncle Hal + Tess > Rory, Sky
  Opa Finn + Oma Ruth > Dad, Uncle Joe, Uncle Ned, Aunt Vera
  Walt + Xena > Yara, Zoe
  Uncle Joe + Yara > Tara, Tom
  Uncle Ned + Zoe > Bo, Cy
  Aunt Vera > Dex
  Great Eli > Oma Ruth, Aunt Flo
  Aunt Flo > Gwen
  Gwen > Hana, Igor
`);

/** Shapes that need crossing lines, or that a drawing can easily get wrong, one at a time. */
export const HARD_SHAPES: Record<string, TestFamily> = {
  'only children on both sides': readFamily(`
    Mom + Dad > You
    Opa Max + Oma Lena > Mom
    Opa Finn + Oma Ruth > Dad`),
  'four great-grandparent couples': readFamily(`
    Mom + Dad > You
    Opa Max + Oma Lena > Mom
    Opa Finn + Oma Ruth > Dad
    A1 + A2 > Opa Max
    B1 + B2 > Oma Lena
    C1 + C2 > Opa Finn
    D1 + D2 > Oma Ruth`),
  'cousins who married': readFamily(`
    Opa + Oma > Ann, Bob, Cat
    Ann + Al > Dee, Eli
    Bob + Bea > Fay, Gus
    Eli + Fay > You, Hal`),
  'an uncle who married his niece': readFamily(`
    Opa + Oma > Ann, Bob
    Ann + Al > Dee, Eli
    Bob + Dee > You`),
  'two brothers who married two sisters': readFamily(`
    Opa + Oma > Ann, Bob, Cat
    Gus + Ivy > Dee, Eva
    Ann + Dee > You, Hal
    Bob + Eva > Kit, Lou`),
  'three partners': readFamily(`
    Dad + Ann > You
    Dad + Bea > Kit
    Dad + Cat > Lou, Moe
    Opa + Oma > Dad, Joe`),
  'two parents and a stepdad': readFamily(`
    Mom + Dad > You
    Mom + Stan
    Stan > You
    Mom + Stan > Kit`),
  'divorced, both with someone new': readFamily(`
    Mom / Dad > You, Ann
    Mom + Stan > Kit
    Stan / Una > Lou
    Dad + Bea > Moe
    Opa + Oma > Mom, Joe
    You ~ Lou`),
  'two exes and a partner': readFamily(`
    Dad / Ann > You
    Dad / Bea > Kit
    Dad + Cat > Lou`),
  'an ex without children': readFamily(`
    Mom + Dad > You
    Opa + Oma > Mom, Joe
    Joe / Una
    Joe + Pia > Kit`),
  'brothers and sisters without parents': readFamily(`
    You = Ann
    Ann = Bob
    Bob + Bea > Kit`),
  'every sibling has in-laws': readFamily(`
    Mom + Dad > Ann, Bob, You, Cat
    A1 + A2 > Al, Amy
    B1 + B2 > Bea, Bill
    C1 + C2 > Sam, Sue
    D1 + D2 > Dan, Dot
    Ann + Al > Kit
    Bob + Bea > Lou
    You + Sam > Moe
    Cat + Dan > Ned`),
  'people placed without lines': readFamily(`
    Mom + Dad > You
    Una ^ You
    Vic ^ Mom`),
  'one parent at a time': readFamily(`
    Gran > Mom
    Mom > You
    You > Kit
    Kit > Lou`),
};
