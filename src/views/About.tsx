import { A, CONTACT_EMAIL, H2, LegalPage, List } from './legal/LegalPage';

import { StoreBadges } from '@/components/appPromo/StoreLinks';
import { APP_STORES_LIVE } from '@/config/appStores';
import whiteHearts2026Credits from '@/data/whiteHearts2026Credits.json';

const whiteHeartCredits = Object.values(whiteHearts2026Credits);

/**
 * What DouzePoints is and who makes it, for fans. "If you sign in" also
 * answers Google's sign-in review (what the app does, which data it gets, the
 * Limited Use line): change it only together with the privacy policy.
 */
const About = () => (
  <LegalPage title="About DouzePoints" path="/about">
    <p className="text-[17px] leading-[1.55] text-white">
      DouzePoints is a scoreboard simulator for Eurovision and contests like it.
      Pick a real edition or make up your own, give out the jury and televote
      points, and watch the board until there&apos;s a winner. It&apos;s free,
      and you can play without an account.
    </p>

    <H2>Who makes it</H2>
    <p>
      I&apos;m Oleksandr, a Eurovision fan and developer from Ukraine. I build
      and run DouzePoints on my own.
    </p>
    <p>
      It&apos;s a fan project. It isn&apos;t affiliated with or endorsed by the
      European Broadcasting Union or the Eurovision Song Contest, and nothing
      here is a real vote.
    </p>

    {APP_STORES_LIVE && (
      <>
        <H2 id="app">The app</H2>
        <p>
          DouzePoints is also an app for iPhone, iPad and Android. It&apos;s the
          same simulator in full screen, with vibration and your phone&apos;s
          share menu.
        </p>
        <StoreBadges locale="en" />
      </>
    )}

    <H2>If you sign in</H2>
    <p>
      An account keeps your contests and themes, and lets you publish them and
      follow other fans. You can sign in with Google, Apple or a code sent to
      your email.
    </p>
    <p>
      If you choose Google, DouzePoints gets your name, email address and
      profile picture. The email address is how it recognises your account, and
      it&apos;s never shown to anyone. The name and picture go on your profile,
      and you can change both.
    </p>
    <p>
      DouzePoints asks Google for nothing else. It uses what it gets only as the{' '}
      <A href="https://developers.google.com/terms/api-services-user-data-policy">
        Google API Services User Data Policy
      </A>{' '}
      allows, including the Limited Use requirements.
    </p>
    <p>
      There are no ads, and your data isn&apos;t sold. The details are in the{' '}
      <A href="/privacy">Privacy Policy</A> and the{' '}
      <A href="/terms">Terms of Use</A>.
    </p>

    <H2 id="credits">Credits</H2>
    <p>
      The 2026-style heart flags with a white outline come from{' '}
      <A href="https://commons.wikimedia.org/wiki/Category:Heart-flags_of_Eurovision">
        Wikimedia Commons
      </A>
      . Countries without one there use a heart generated from their flag.
    </p>
    <details>
      <summary className="cursor-pointer rounded-lg font-semibold leading-[44px] text-white marker:text-white/50">
        Authors and licences ({whiteHeartCredits.length} files)
      </summary>
      <ul className="space-y-1.5 pb-2 pt-1 text-[14px]">
        {whiteHeartCredits.map((credit) => (
          <li key={credit.file}>
            <A href={credit.page}>{credit.file}</A>
            {' by '}
            {credit.author}, {credit.license}
          </li>
        ))}
      </ul>
    </details>
    <p>
      Most round and square flags, and the flags of Malta and Liechtenstein,
      come from <A href="https://github.com/lipis/flag-icons">flag-icons</A> by
      Panayiotis Lipiridis (MIT licence).
    </p>
    <p>
      Artists and songs of the official contests come from the{' '}
      <A href="https://github.com/EurovisionAPI/dataset">
        Unofficial Eurovision Song Contest Dataset
      </A>{' '}
      by EurovisionAPI.
    </p>

    <H2>Copyright</H2>
    <p>
      If something here is yours and shouldn&apos;t be,{' '}
      <A href={`mailto:${CONTACT_EMAIL}`}>email me</A> with:
    </p>
    <List>
      <li>the DouzePoints page it&apos;s on</li>
      <li>the work it&apos;s taken from</li>
      <li>
        the name and reply email address of the copyright holder or their
        representative
      </li>
      <li>
        a statement that this use isn&apos;t authorised, and that you are the
        holder or represent them
      </li>
    </List>

    <H2>Contact</H2>
    <p>
      Questions, bugs, ideas:{' '}
      <A href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</A>
    </p>
  </LegalPage>
);

export default About;
