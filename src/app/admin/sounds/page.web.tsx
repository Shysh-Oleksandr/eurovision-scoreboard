'use client';

import { useEffect, useId, useState } from 'react';

import { useRouter } from 'next/navigation';

import LibraryTab from './LibraryTab';
import OfficialTab, { type DraftChoices } from './OfficialTab';
import SoundsTab from './SoundsTab';
import SuggestionsTab from './SuggestionsTab';
import ThemesTab from './ThemesTab';

import { useOfficialRowsQuery } from '@/api/soundSuggestions';
import SegmentedTabs from '@/components/common/SegmentedTabs';
import { useAuthStore } from '@/state/useAuthStore';

const TABS = [
  { value: 'sounds', label: 'Sounds' },
  { value: 'themes', label: 'Themes' },
  { value: 'official', label: 'Official themes' },
  { value: 'library', label: 'Library' },
] as const;

type Tab = (typeof TABS)[number]['value'];

/**
 * The sound library's admin page (docs/sound-library.md): what fans use, to
 * add or skip; their themes, to make sets from; the official themes' drafts;
 * and the library itself. Website only, English, admins only.
 */
function AdminSoundsPage() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const waiting = useOfficialRowsQuery(!!user?.isAdmin).data?.waiting ?? 0;
  const titleId = useId();
  const [tab, setTab] = useState<Tab>('sounds');
  /** The official theme whose sounds are chosen by hand. */
  const [byHandId, setByHandId] = useState<string | null>(null);
  const [choices, setChoices] = useState<Record<string, DraftChoices>>({});

  useEffect(() => {
    if (accessToken !== null && (!user || !user.isAdmin)) router.push('/');
  }, [user, accessToken, router]);

  if (!user?.isAdmin) {
    return (
      <div className="min-h-screen bg-p-950 p-8 text-white">
        Checking access…
      </div>
    );
  }

  return (
    <div className="safe-area-padding h-full overflow-y-auto bg-p-950 text-white">
      <main className="dp-flat mx-auto max-w-[1240px] px-3 pb-[60px] pt-4 md:px-7 md:pb-[90px] md:pt-[26px]">
        <header className="mb-5 flex flex-wrap items-center gap-x-[22px] gap-y-3">
          <h1
            id={titleId}
            className="text-[24px] font-extrabold tracking-[-0.022em]"
          >
            Sounds
          </h1>
          <SegmentedTabs
            className="flex max-w-full flex-nowrap overflow-x-auto [&>button]:flex-none [&>button]:!px-[11px] md:[&>button]:!px-4"
            tabs={TABS.map(({ value, label }) => ({
              value,
              label:
                value === 'official' && waiting > 0
                  ? `${label} (${waiting})`
                  : label,
            }))}
            value={tab}
            onChange={(value) => {
              setTab(value);
              setByHandId(null);
            }}
            ariaLabelledBy={titleId}
          />
        </header>
        {tab === 'sounds' && <SoundsTab />}
        {tab === 'themes' && <ThemesTab />}
        {tab === 'official' && !byHandId && (
          <SuggestionsTab onByHand={setByHandId} />
        )}
        {tab === 'official' && byHandId && (
          <OfficialTab
            startId={byHandId}
            onBack={() => setByHandId(null)}
            choices={choices}
            onChange={(themeId, next) =>
              setChoices((all) => ({ ...all, [themeId]: next }))
            }
          />
        )}
        {tab === 'library' && <LibraryTab />}
      </main>
    </div>
  );
}

export default AdminSoundsPage;
