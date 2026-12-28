import { describe, expect, it } from 'vitest';

import { sharesOneFlag } from './sharesOneFlag';

const entry = (code: string, flag?: string) => ({ code, name: code, flag });

describe('sharesOneFlag', () => {
  it('is true when every entry has the same flag', () => {
    expect(
      sharesOneFlag([
        entry('custom-nf-al-1', '/flags/al.svg'),
        entry('custom-nf-al-2', '/flags/al.svg'),
      ]),
    ).toBe(true);
  });

  it("matches a country's code with its flag's address", () => {
    expect(
      sharesOneFlag([entry('AL'), entry('custom-nf-al-2', '/flags/al.svg')]),
    ).toBe(true);
  });

  it('is false as soon as one entry has its own picture', () => {
    expect(
      sharesOneFlag([
        entry('custom-1', '/flags/al.svg'),
        entry('custom-2', '/flags/al.svg'),
        entry('custom-3', 'https://example.com/me.png'),
      ]),
    ).toBe(false);
  });

  it('is true for entries without any flag (the globe)', () => {
    expect(sharesOneFlag([entry('custom-1'), entry('custom-2')])).toBe(true);
  });

  it('is false for one entry, none, and an ordinary line-up', () => {
    expect(sharesOneFlag([entry('custom-1', '/flags/al.svg')])).toBe(false);
    expect(sharesOneFlag([])).toBe(false);
    expect(sharesOneFlag(null)).toBe(false);
    expect(sharesOneFlag([entry('SE'), entry('NO')])).toBe(false);
  });

  it('follows a withdrawal', () => {
    const own = entry('custom-3', 'https://example.com/me.png');
    const rest = [
      entry('custom-1', '/flags/al.svg'),
      entry('custom-2', '/flags/al.svg'),
    ];

    expect(sharesOneFlag([...rest, own])).toBe(false);
    expect(sharesOneFlag(rest)).toBe(true);
  });
});
