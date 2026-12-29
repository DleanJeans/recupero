// @ts-nocheck - uses node fs/path, whose typings are present in CI but not in every setup
const fs = require('fs');
const path = require('path');

const src = path.join(__dirname, '..', 'src');
const read = file => fs.readFileSync(path.join(src, file), 'utf8');

/** `navigate` opens a second copy of a screen that is already open below, so what was typed there got lost (REC-139). */
describe('going back to an open form with an answer', () => {
  it('a new category returns to the behavior form it was added from', () => {
    expect(read('screens/category-form-screen/index.tsx')).toMatch(
      /navigation\.popTo\('BehaviorForm', \{ selectedCategoryId: newCategory\.id \}, \{ merge: true \}\)/,
    );
  });

  it('no screen hands params back with navigate and merge', () => {
    const offenders = fs
      .readdirSync(src, { recursive: true })
      .map(file => file.split(path.sep).join('/'))
      .filter(file => /\.tsx?$/.test(file))
      .filter(file => /navigate\(\{[^)]*merge: true/.test(read(file)));
    expect(offenders).toEqual([]);
  });
});
