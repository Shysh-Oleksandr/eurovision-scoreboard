import { describe, expect, it } from 'vitest';

import {
  canonicalPair,
  historyPath,
  isHistoryPath,
  parseHistoryPath,
  yoursPath,
} from './route';

describe('History routes', () => {
  it('reads every kind of History path', () => {
    expect(parseHistoryPath('/history')).toEqual({
      kind: 'front',
      series: 'esc',
    });
    expect(parseHistoryPath('/history/')).toEqual({
      kind: 'front',
      series: 'esc',
    });
    expect(parseHistoryPath('/history/jesc')).toEqual({
      kind: 'front',
      series: 'jesc',
    });
    expect(parseHistoryPath('/history/esc/2024')).toEqual({
      kind: 'edition',
      series: 'esc',
      year: 2024,
    });
    expect(parseHistoryPath('/history/esc/2024/UA')).toEqual({
      kind: 'edition',
      series: 'esc',
      year: 2024,
      entry: 'ua',
    });
    expect(parseHistoryPath('/history/jesc/2018/gb-wls')).toMatchObject({
      entry: 'gb-wls',
    });
    expect(parseHistoryPath('/history/esc/1956/ch-2')).toMatchObject({
      entry: 'ch-2',
    });
    expect(parseHistoryPath('/history/country/ie')).toEqual({
      kind: 'country',
      code: 'IE',
    });
    expect(parseHistoryPath('/history/country/gb-wls')).toEqual({
      kind: 'country',
      code: 'GB-WLS',
    });
  });

  it('reads v2’s pages (countries, Junior country pages, two countries, records)', () => {
    expect(parseHistoryPath('/history/countries')).toEqual({
      kind: 'countries',
    });
    expect(parseHistoryPath('/history/jesc/country/IE')).toEqual({
      kind: 'country',
      code: 'IE',
      series: 'jesc',
    });
    expect(parseHistoryPath('/history/esc/country/ie')).toEqual({
      kind: 'country',
      code: 'IE',
    });
    expect(parseHistoryPath('/history/country/gr/cy')).toEqual({
      kind: 'pair',
      a: 'GR',
      b: 'CY',
    });
    expect(parseHistoryPath('/history/records')).toEqual({
      kind: 'records',
      series: 'esc',
    });
    expect(parseHistoryPath('/history/jesc/records')).toEqual({
      kind: 'records',
      series: 'jesc',
    });
    for (const path of [
      '/history/countries/ie',
      '/history/country/ie/ie',
      '/history/country/ie/gb/fr',
      '/history/country/ie/ireland',
      '/history/records/2024',
      '/history/jesc/country',
      '/history/jesc/country/ie/gb',
    ]) {
      expect(parseHistoryPath(path), path).toBeNull();
    }
  });

  it('writes v2’s paths and round-trips them', () => {
    const routes = [
      { kind: 'countries' as const },
      { kind: 'country' as const, code: 'IE', series: 'jesc' as const },
      { kind: 'pair' as const, a: 'GR', b: 'CY' },
      { kind: 'records' as const, series: 'esc' as const },
      { kind: 'records' as const, series: 'jesc' as const },
    ];

    expect(routes.map(historyPath)).toEqual([
      '/history/countries',
      '/history/jesc/country/ie',
      '/history/country/gr/cy',
      '/history/records',
      '/history/jesc/records',
    ]);
    for (const route of routes) {
      expect(parseHistoryPath(historyPath(route))).toEqual(route);
    }
    expect(canonicalPair('GR', 'CY')).toEqual({
      kind: 'pair',
      a: 'CY',
      b: 'GR',
    });
  });

  it('turns down what isn’t one', () => {
    for (const path of [
      '/',
      '/historyx',
      '/history/asia',
      '/history/esc/24',
      '/history/esc/2024/ukraine',
      '/history/esc/2024/ua/more',
      '/history/country',
      '/history/country/ireland',
    ]) {
      expect(parseHistoryPath(path), path).toBeNull();
    }
    expect(isHistoryPath('/historyx')).toBe(false);
    expect(isHistoryPath('/history/esc')).toBe(true);
  });

  it('writes the paths it reads', () => {
    for (const path of [
      '/history',
      '/history/jesc',
      '/history/esc/2024',
      '/history/esc/1956/ch-2',
      '/history/country/ie',
    ]) {
      const route = parseHistoryPath(path);

      expect(route && historyPath(route), path).toBe(path);
    }
    expect(historyPath({ kind: 'front', series: 'esc' })).toBe('/history');
  });

  it('reads and writes the fan’s own pages', () => {
    const id = '6b33ac4a28304ddc6a518f34';

    for (const path of [
      '/history/yours',
      '/history/yours/countries',
      '/history/yours/records',
      '/history/yours/country/gb-wls',
      `/history/yours/contest/${id}`,
      `/history/yours/contest/${id}/pt`,
      // A custom entry's code keeps its case.
      `/history/yours/contest/${id}/custom-Ab_9-x`,
      '/history/yours/country/custom-Ab_9-x',
    ]) {
      const route = parseHistoryPath(path);

      expect(route?.kind, path).toBe('yours');
      expect(route && historyPath(route), path).toBe(path);
    }
    expect(parseHistoryPath('/history/yours/country/pt')).toEqual({
      kind: 'yours',
      page: 'country',
      code: 'PT',
    });
    for (const path of [
      '/history/yours/nope',
      '/history/yours/country',
      '/history/yours/country/portugal',
      '/history/yours/contest',
      '/history/yours/contest/123',
      '/history/yours/records/pt',
      `/history/yours/contest/${id}/pt/more`,
    ]) {
      expect(parseHistoryPath(path), path).toBeNull();
    }
  });

  it('reads and writes another fan’s pages', () => {
    const fan = '6b27e1cda1ec77530ab751ed';
    const id = '6b33ac4a28304ddc6a518f34';

    for (const page of [
      '',
      '/countries',
      '/records',
      '/country/gb-wls',
      '/country/custom-Ab_9-x',
      `/contest/${id}`,
      `/contest/${id}/pt`,
    ]) {
      const path = `/history/fan/${fan}${page}`;
      const route = parseHistoryPath(path);

      expect(route, path).toMatchObject({ kind: 'yours', fan });
      expect(route && historyPath(route), path).toBe(path);
    }
    expect(yoursPath({ page: 'records' }, fan)).toBe(
      `/history/fan/${fan}/records`,
    );
    for (const path of [
      '/history/fan',
      '/history/fan/kyle',
      `/history/fan/${fan}/nope`,
    ]) {
      expect(parseHistoryPath(path), path).toBeNull();
    }
  });
});
