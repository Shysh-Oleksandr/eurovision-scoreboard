import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { crc32 } from './crc32';
import { storedZip } from './storedZip';

const bytesOf = (blob: Blob): Promise<Uint8Array> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
const file = (name: string, content: string) => {
  const bytes = new TextEncoder().encode(content);

  return { name, blob: new Blob([bytes]), crc: crc32(bytes) };
};
const FILES = [
  file('06 Greece.png', 'first'),
  file('07 Greece 2.png', 'x'.repeat(70_000)),
  file('Їжак.png', 'Ї'),
  file('Öland.png', ''),
];
/** macOS and the CI machines have it; where it's missing there's no test. */
const hasUnzip = (() => {
  try {
    execFileSync('unzip', ['-v'], { stdio: 'ignore' });

    return true;
  } catch {
    return false;
  }
})();

describe('storedZip', () => {
  it('knows the checksum zips use', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
  });

  it('says which names are UTF-8, and when it was made', async () => {
    const zip = await bytesOf(
      storedZip([file('Їжак.png', 'a')], new Date(2027, 0, 1, 20, 30, 42)),
    );
    const view = new DataView(zip.buffer);

    expect(view.getUint32(0, true)).toBe(0x04034b50);
    expect(view.getUint16(6, true)).toBe(0x0800);
    expect(view.getUint16(10, true)).toBe((20 << 11) | (30 << 5) | 21);
    expect(view.getUint16(12, true)).toBe((47 << 9) | (1 << 5) | 1);
  });

  it.runIf(hasUnzip)('opens, with the same files in it', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'zip-'));
    const path = join(dir, 'a.zip');

    writeFileSync(path, await bytesOf(storedZip(FILES)));
    expect(execFileSync('unzip', ['-t', path]).toString()).toContain(
      'No errors',
    );
    // macOS's own, which Finder uses, keeps every name as it is.
    if (process.platform === 'darwin') {
      execFileSync('ditto', ['-x', '-k', path, join(dir, 'out')]);
      expect(
        readdirSync(join(dir, 'out'))
          .map((name) => name.normalize('NFC'))
          .sort(),
      ).toEqual(FILES.map((f) => f.name).sort());
      expect(readFileSync(join(dir, 'out', '06 Greece.png'), 'utf8')).toBe(
        'first',
      );
    }
  });
});
