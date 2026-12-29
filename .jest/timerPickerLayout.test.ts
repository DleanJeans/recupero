import { readFileSync } from 'fs';
import { join } from 'path';

const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('Timer picker list height (REC-134)', () => {
  const selector = read('src/screens/task-screen/components/behavior-selector.tsx');
  const picker = read('src/screens/timer-screen/components/timer-picker.tsx');

  it('lets the list fill the space above the buttons instead of capping it', () => {
    expect(selector).toMatch(/timerBehaviorList: \{\s*(\/\/.*\s*)?height: 200,\s*flexGrow: 1,/);
    expect(selector).toMatch(/behaviorPickerFill: \{\s*flexGrow: 1,/);
    expect(picker).toMatch(/containerList: \{ flexGrow: 1 \}/);
  });
});
