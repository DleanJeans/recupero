// biome-ignore lint/style/noCommonJs: node modules in a test without node typings
declare const require: (name: string) => any;
declare const __dirname: string;
const fs = require('fs');
const path = require('path');

/** Icon values can be an image URL, a mix or a stack, so they must be drawn with AppIcon (or IconTile), never
 *  placed straight into a <Text>. This has shown a raw image URL on screen twice. */
const SRC = path.join(__dirname, '..', 'src');
const ALLOWED = new Set(['components/app-icon.tsx', 'components/stack-layers.tsx', 'components/icon-picker']);

const ICON_FIELD =
  /\{\s*(?:[\w.?]*\.)?(?:groupEmoji|nodeEmoji|project\.emoji|node\.emoji|place\??\.emoji|person\.emoji|behavior\.icon|task\.icon|source\.emoji|category\.emoji)\s*(?:\?\?|\|\|)?[^}]*\}/;

function listFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry: any) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return listFiles(full);
    return /\.tsx$/.test(entry.name) ? [full] : [];
  });
}

describe('icon values are drawn with AppIcon', () => {
  it('never renders an icon field as text in a <Text>', () => {
    const offenders: string[] = [];
    for (const file of listFiles(SRC)) {
      const rel = path.relative(SRC, file).split(path.sep).join('/');
      if ([...ALLOWED].some((a: string) => rel === a || rel.startsWith(`${a}/`))) continue;
      const lines = fs.readFileSync(file, 'utf8').split('\n');
      lines.forEach((line: string, i: number) => {
        // JSX child text: a line that is only an {expression}, or text right after a tag.
        const isChild = /^\s*\{/.test(line) || />\s*\{/.test(line);
        if (isChild && ICON_FIELD.test(line) && !/value=|iconText\(/.test(line)) offenders.push(`${rel}:${i + 1}`);
      });
    }
    expect(offenders).toEqual([]);
  });
});
