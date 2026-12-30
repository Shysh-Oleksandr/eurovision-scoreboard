import { describe, expect, it } from 'vitest';

import {
  compareSoundYears,
  formatSoundLength,
  soundLabelText,
  soundLabelUnderMoment,
} from './labels';
import { pageLinkSite } from './pageLinks';

const names = { douzePoints: '12 points', newLeader: 'New leader' };
const momentName = (moment: string) => names[moment as keyof typeof names];

describe('sound labels', () => {
  it('names a sound by moment and year, numbered when two are the same', () => {
    const label = { moment: 'douzePoints', year: '2026' } as const;

    expect(soundLabelText(label, momentName)).toBe('12 points 2026');
    expect(soundLabelText({ ...label, number: 3 }, momentName)).toBe(
      '12 points 2026 (3)',
    );
    expect(
      soundLabelText({ moment: 'douzePoints', year: 'JESC-2024' }, momentName),
    ).toBe('12 points JESC 2024');
    expect(soundLabelText({ moment: 'douzePoints' }, momentName)).toBe(
      '12 points',
    );
    expect(soundLabelText({ ...label, name: 'Lights' }, momentName)).toBe(
      'Lights',
    );
  });

  it('leaves the moment out under its own name only', () => {
    const label = { moment: 'douzePoints', year: '2026', number: 3 } as const;

    expect(soundLabelUnderMoment(label, 'douzePoints', momentName)).toBe(
      '2026 (3)',
    );
    expect(soundLabelUnderMoment(label, 'newLeader', momentName)).toBe(
      '12 points 2026 (3)',
    );
    expect(
      soundLabelUnderMoment(
        { moment: 'douzePoints' },
        'douzePoints',
        momentName,
      ),
    ).toBe('');
  });

  it('writes lengths as minutes and seconds', () => {
    expect(formatSoundLength(200)).toBe('0:01');
    expect(formatSoundLength(11_600)).toBe('0:12');
    expect(formatSoundLength(59_700)).toBe('1:00');
    expect(formatSoundLength(187_000)).toBe('3:07');
  });

  it('sorts years newest first, Eurovision before Junior and Asia', () => {
    expect(
      ['ASIA-2026', '2016', 'JESC-2026', '2026', 'JESC-2021'].sort(
        compareSoundYears,
      ),
    ).toEqual(['2026', '2016', 'JESC-2026', 'JESC-2021', 'ASIA-2026']);
  });
});

describe('pageLinkSite', () => {
  it('names the site of a link that opens a page', () => {
    expect(pageLinkSite('https://youtu.be/abc')).toBe('YouTube');
    expect(pageLinkSite('https://www.youtube.com/watch?v=abc')).toBe('YouTube');
    expect(pageLinkSite('https://open.spotify.com/track/1')).toBe('Spotify');
    expect(pageLinkSite('https://drive.google.com/file/d/1')).toBe('Google');
  });

  it('lets direct files and look-alike hosts through', () => {
    expect(pageLinkSite('https://cdn.example.com/youtube.com.mp3')).toBeNull();
    expect(pageLinkSite('https://notyoutube.com/a.mp3')).toBeNull();
    expect(pageLinkSite('https://storage.googleapis.com/a.mp3')).toBeNull();
    expect(pageLinkSite('nonsense')).toBeNull();
  });
});
