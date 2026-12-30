/**
 * Who was called when to give their votes, and who used a jury, in the
 * editions before the app's first lineups (docs/adding-contest-editions.md,
 * "Older editions"). The results files don't have it. Written by hand from
 * each edition's article on the English Wikipedia ("Eurovision Song Contest
 * 1974", "Junior Eurovision Song Contest 2005"), read on 2026-12-29: the
 * "Detailed voting results" table lists the voters in the order they gave
 * their votes and colours the juries, "Spokespersons" repeats the order from
 * 1994 on.
 *
 * `yarn import:older-editions` turns it into the lineup files' `realSetup`
 * and checks every code against the edition.
 */
export interface OlderEditionVoting {
  /**
   * `running`: as they sang; `reverse`: the last to sing first; or the codes
   * themselves, `juror-1` being the Kids Jury.
   */
  order: 'running' | 'reverse' | string[];
  /** Televote years: who used only a jury. */
  jury?: string[];
  /** Junior: a Kids Jury gave its points first. */
  kidsJury?: true;
}

export const OLDER_EDITIONS_VOTING: Record<
  'esc' | 'jesc',
  Record<number, OlderEditionVoting>
> = {
  esc: {
    1957: { order: 'reverse' },
    1958: { order: 'reverse' },
    1959: { order: 'reverse' },
    1960: { order: 'reverse' },
    1961: { order: 'reverse' },
    1962: { order: 'reverse' },
    1963: { order: 'running' },
    1964: { order: 'running' },
    1965: { order: 'running' },
    1966: { order: 'running' },
    1967: { order: 'running' },
    1968: { order: 'running' },
    1969: { order: 'running' },
    1970: { order: 'running' },
    1971: { order: 'running' },
    1972: { order: 'running' },
    1973: { order: 'running' },
    // Drawn by lot before the show.
    1974: {
      order: [
        'FI',
        'LU',
        'IL',
        'NO',
        'GB',
        'YU',
        'GR',
        'IE',
        'DE',
        'PT',
        'NL',
        'SE',
        'ES',
        'MC',
        'CH',
        'BE',
        'IT',
      ],
    },
    1975: { order: 'running' },
    1976: { order: 'running' },
    1977: { order: 'running' },
    1978: { order: 'running' },
    1979: { order: 'running' },
    1980: { order: 'running' },
    1981: { order: 'running' },
    1982: { order: 'running' },
    1983: { order: 'running' },
    1984: { order: 'running' },
    1985: { order: 'running' },
    1986: { order: 'running' },
    1987: { order: 'running' },
    1988: { order: 'running' },
    1989: { order: 'running' },
    1990: { order: 'running' },
    1991: { order: 'running' },
    1992: { order: 'running' },
    // Malta was passed over at first and called last.
    1993: {
      order: [
        'IT',
        'TR',
        'DE',
        'CH',
        'DK',
        'GR',
        'BE',
        'IS',
        'AT',
        'PT',
        'FR',
        'SE',
        'IE',
        'LU',
        'SI',
        'FI',
        'BA',
        'GB',
        'NL',
        'HR',
        'ES',
        'CY',
        'IL',
        'NO',
        'MT',
      ],
    },
    1994: { order: 'running' },
    1995: { order: 'running' },
    1996: { order: 'running' },
    // The first televotes: Austria, Germany, Switzerland, Sweden, the UK.
    1997: {
      order: 'running',
      jury: [
        'CY',
        'TR',
        'NO',
        'IE',
        'SI',
        'NL',
        'IT',
        'ES',
        'PL',
        'EE',
        'BA',
        'PT',
        'GR',
        'MT',
        'HU',
        'RU',
        'DK',
        'FR',
        'HR',
        'IS',
      ],
    },
    1998: { order: 'running', jury: ['HU', 'RO', 'TR'] },
    1999: { order: 'running', jury: ['LT', 'TR', 'IE', 'BA'] },
    2000: { order: 'running', jury: ['NL', 'RO', 'RU', 'MK', 'LV', 'TR'] },
    // Some countries mixed jury and televote half and half; the article names none.
    2001: { order: 'running' },
    // As in 2001.
    2002: { order: 'running' },
    2003: { order: 'running', jury: ['IE', 'BA', 'RU'] },
  },
  jesc: {
    2003: { order: 'running' },
    2004: { order: 'running' },
    // Cyprus withdrew its song and still voted.
    2005: {
      order: [
        'CY',
        'GR',
        'DK',
        'HR',
        'RO',
        'GB',
        'SE',
        'RU',
        'MK',
        'NL',
        'CS',
        'LV',
        'BE',
        'MT',
        'NO',
        'ES',
        'BY',
      ],
    },
    2006: { order: 'running' },
    2007: { order: 'running' },
    2008: {
      order: [
        'RO',
        'AM',
        'BY',
        'RU',
        'GR',
        'BE',
        'BG',
        'RS',
        'MT',
        'NL',
        'UA',
        'LT',
        'CY',
        'GE',
        'MK',
      ],
      jury: ['UA'],
    },
    // Sweden showed the contest a day later.
    2009: { order: 'running', jury: ['SE'] },
    2010: { order: 'running' },
    2011: { order: 'running' },
    2012: {
      order: [
        'juror-1',
        'BY',
        'SE',
        'AZ',
        'BE',
        'RU',
        'IL',
        'AL',
        'AM',
        'UA',
        'MD',
        'NL',
        'GE',
      ],
      kidsJury: true,
    },
    2013: { order: 'running', kidsJury: true },
    2014: { order: 'running', kidsJury: true, jury: ['SM', 'SI'] },
    2015: { order: 'running', kidsJury: true, jury: ['AU', 'SM'] },
  },
};
