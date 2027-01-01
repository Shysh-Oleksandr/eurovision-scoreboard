'use client';
import React from 'react';

import Link from 'next/link';

import { SettingsRow } from '../rows/SettingsRow';

/**
 * Development only (the settings model gates it): the way into the Haptics
 * lab from inside the app shell, which has no address bar. English only.
 */
export const HapticsLabLink: React.FC = () => (
  <SettingsRow
    label="Haptics lab"
    hint="Dev only: play and tune every cue on this phone."
    keepBeside
  >
    <Link href="/dev/haptics-lab" className="dp-lib-link">
      Open
    </Link>
  </SettingsRow>
);
