import { readFileSync } from 'fs';
import { join } from 'path';

const APK_URL = 'https://github.com/DleanJeans/recupero/releases/latest';
const read = (p: string) => readFileSync(join(__dirname, '..', p), 'utf8');

describe('OTA ntfy click target', () => {
  it('opens the latest APK release from the EAS workflow', () => {
    expect(read('.github/workflows/eas.yml')).toContain(`ota-click-url: ${APK_URL}`);
  });
  it('opens the latest APK release from scripts/ota.sh', () => {
    expect(read('scripts/ota.sh')).toContain(`Click: ${APK_URL}`);
  });
});
