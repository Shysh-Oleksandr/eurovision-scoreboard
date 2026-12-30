'use client';

import {
  ChevronDown,
  Check,
  Flag,
  Globe,
  Lock,
  Pencil,
  Trash2,
  Upload,
  User,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useId, useLayoutEffect, useRef, useState } from 'react';

import LibrarySearchField from '../../library/LibrarySearchField';

import FontRow from './FontRow';
import {
  builtinSelection,
  customSelection,
  FontSelection,
  isFontSelected,
  isSameSelection,
  selectionLabel,
} from './fontSelection';
import { useFontActions } from './useFontActions';
import { useFontText } from './useFontText';

import {
  fontToSnapshot,
  type PublicFontsSort,
  useMyFontsQuery,
  usePublicFontsQuery,
} from '@/api/fonts';
import AnchoredMenu, {
  type AnchoredMenuEntry,
} from '@/components/common/AnchoredMenu';
import Button from '@/components/common/Button';
import SegmentedTabs from '@/components/common/SegmentedTabs';
import SignInButtons from '@/components/common/SignInButtons';
import { QueryNotice } from '@/components/offline/OfflineNotice';
import { useDebounce } from '@/hooks/useDebounce';
import { fitStepAttributes, useFitStep } from '@/hooks/useFitStep';
import { useQueryView } from '@/hooks/useQueryView';
import { useIsOffline } from '@/state/connectivityStore';
import { useGeneralStore } from '@/state/generalStore';
import { openReportDialog } from '@/state/reportDialogStore';
import { useAuthStore } from '@/state/useAuthStore';
import { FONT_ALIAS_ALLOWLIST } from '@/theme/fontAliases';
import { useSurfaceTheme } from '@/theme/surfaceTheme';
import type { Font } from '@/types/font';

type FontPlace = 'yours' | 'builtin' | 'community';

const SORTS: PublicFontsSort[] = ['added', 'newest', 'name'];

/**
 * Roomiest first: with counts, without, the sort on a row of its own, then
 * smaller names, then names that scroll.
 */
const PLACES_STEPS = [
  { places: 'counts' },
  { places: 'names' },
  { places: 'stack' },
  { places: 'small' },
  { places: 'scroll' },
] as const;

/** The well gives way first, so it's what overflows. */
const WELL = { targets: '[role="tablist"]' };

const BUILTINS = FONT_ALIAS_ALLOWLIST.map((alias) => builtinSelection(alias));

interface FontBrowserProps {
  value: FontSelection | null;
  /** `source`: someone else's font, not among the account's own yet. */
  onPick: (selection: FontSelection, source?: Font) => void;
  /** Above the list, outside a search ("Same as interface"). */
  firstRow?: React.ReactNode;
  mode?: 'try' | 'choose';
  /** The words each row is drawn with, instead of the font's name. */
  sample?: string;
  /** The font being copied to the account's own. */
  busyId?: string | null;
  onEdit: (font: Font) => void;
  onUpload: () => void;
  onFontChanged: (font: Font) => void;
  onFontDeleted: (id: string) => void;
}

/**
 * Every font there is to choose from: Yours, Built-in and Community, with
 * one search over all three. It knows nothing about themes or designs: the
 * theme editor's Fonts tab and the graphics studio's window use the same.
 */
const FontBrowser: React.FC<FontBrowserProps> = ({
  value,
  onPick,
  firstRow,
  mode = 'try',
  sample,
  busyId,
  onEdit,
  onUpload,
  onFontChanged,
  onFontDeleted,
}) => {
  const t = useTranslations('widgets.themes.fonts');
  const tWidgets = useTranslations('widgets');
  const tModeration = useTranslations('moderation');
  const text = useFontText();
  const user = useAuthStore((s) => s.user);
  const setSelectedProfileUser = useGeneralStore(
    (s) => s.setSelectedProfileUser,
  );
  const offline = useIsOffline();
  const dataTheme = useSurfaceTheme();
  const labelId = useId();
  const listId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const placesRef = useRef<HTMLDivElement>(null);

  const [chosenPlace, setChosenPlace] = useState<FontPlace | null>(null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<PublicFontsSort>('added');
  const [sortAnchor, setSortAnchor] = useState<HTMLButtonElement | null>(null);
  const [sortOpen, setSortOpen] = useState(false);
  const [menu, setMenu] = useState<{
    anchor: HTMLElement;
    font: Font;
    place: 'yours' | 'community';
  } | null>(null);

  const query = search.trim().toLowerCase();
  const debouncedQuery = useDebounce(query, 350);
  const isSearching = query !== '';

  const mineQuery = useMyFontsQuery({ enabled: !!user });
  const mineView = useQueryView(mineQuery);
  const mine = (user && mineQuery.data?.fonts) || [];

  const communityQuery = usePublicFontsQuery({
    // Only a search waits: clearing it goes straight back.
    search: isSearching ? debouncedQuery : '',
    sort,
  });
  const communityView = useQueryView(communityQuery);
  const community =
    communityQuery.data?.pages.flatMap((page) => page.fonts) ?? [];
  const communityTotal = communityQuery.data?.pages[0]?.total;
  const isCommunityFresh =
    query === debouncedQuery && !communityQuery.isPlaceholderData;

  const actions = useFontActions({
    onChanged: onFontChanged,
    onDeleted: onFontDeleted,
  });

  // Opens on Yours for whoever has fonts, once that's known.
  const place: FontPlace =
    chosenPlace ??
    (user && (mineView === 'loading' || mine.length > 0) ? 'yours' : 'builtin');

  const placesStep = useFitStep(placesRef, PLACES_STEPS, WELL);

  const byName = (name: string) => name.toLowerCase().includes(query);
  const mineShown = isSearching ? mine.filter((f) => byName(f.name)) : mine;
  const builtinShown = isSearching
    ? BUILTINS.filter((s) => byName(selectionLabel(s)))
    : BUILTINS;

  const pickCommunity = (font: Font) => {
    const ownId = font.userId === user?._id ? font._id : font.mineId;
    const own = ownId && mine.find((f) => f._id === ownId);

    if (own) onPick(customSelection(fontToSnapshot(own)));
    else if (ownId) {
      onPick(customSelection({ ...fontToSnapshot(font), _id: ownId }));
    } else onPick(customSelection(fontToSnapshot(font)), font);
  };

  const mineRow = (font: Font) => {
    const selection = customSelection(fontToSnapshot(font));

    return (
      <FontRow
        key={font._id}
        mode={mode}
        sample={sample}
        selection={selection}
        line={text.ownLine(selection, font)}
        selected={isFontSelected(value, font)}
        onPick={() => onPick(selection)}
        onMenu={(anchor) => setMenu({ anchor, font, place: 'yours' })}
      />
    );
  };

  const builtinRow = (selection: FontSelection) => (
    <FontRow
      key={selectionLabel(selection)}
      mode={mode}
      sample={sample}
      selection={selection}
      line={text.weights(selection)}
      selected={!!value && isSameSelection(value, selection)}
      onPick={() => onPick(selection)}
    />
  );

  const communityRow = (font: Font) => (
    <FontRow
      key={font._id}
      mode={mode}
      sample={sample}
      selection={customSelection(fontToSnapshot(font))}
      line={text.communityLine(font)}
      // In a search your own copy is right above: one of the two is the pick.
      selected={
        isFontSelected(value, font) &&
        !(isSearching && mineShown.some((f) => isFontSelected(value, f)))
      }
      isBusy={busyId === font._id}
      onPick={() => pickCommunity(font)}
      onMenu={(anchor) => setMenu({ anchor, font, place: 'community' })}
    />
  );

  const communityList = () => (
    <>
      {communityView !== 'ready' ? (
        <QueryNotice
          view={communityView}
          onRetry={() => communityQuery.refetch()}
          className="py-8"
        />
      ) : (
        community.map(communityRow)
      )}
      {communityQuery.hasNextPage && (
        <div className="flex justify-center pt-3">
          <Button
            variant="surface"
            size="md"
            onClick={() => void communityQuery.fetchNextPage()}
            isLoading={communityQuery.isFetchingNextPage}
          >
            {t('showMore')}
          </Button>
        </div>
      )}
    </>
  );

  const uploadButton = (
    <Button
      variant="surface"
      size="lg"
      onClick={onUpload}
      disabled={offline}
      Icon={<Upload className="size-[18px]" aria-hidden />}
    >
      {t('upload')}
    </Button>
  );

  const placeList = () => {
    if (place === 'builtin') return BUILTINS.map(builtinRow);
    if (place === 'community') return communityList();
    if (!user) {
      return (
        <div className="flex flex-col items-center gap-5 px-4 py-9 text-center">
          <p className="max-w-[40ch] text-[14px] font-semibold leading-[1.5] text-white/75 text-balance">
            {t('signInForYours')}
          </p>
          <SignInButtons />
        </div>
      );
    }
    if (mineView !== 'ready') {
      return (
        <QueryNotice view={mineView} onRetry={() => mineQuery.refetch()} />
      );
    }
    if (mine.length === 0) {
      return (
        <div className="flex flex-col items-center gap-4 px-4 py-10 text-center">
          <p className="max-w-[40ch] text-[14px] font-semibold leading-[1.5] text-white/75 text-balance">
            {mode === 'try' ? t('emptyYours') : t('emptyYoursDesign')}
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            {uploadButton}
            <Button
              variant="surface"
              size="lg"
              className="dp-act--quiet"
              onClick={() => setChosenPlace('community')}
            >
              {t('browseCommunity')}
            </Button>
          </div>
        </div>
      );
    }

    return mine.map(mineRow);
  };

  const group = (
    title: string,
    count: number | undefined,
    rows: React.ReactNode,
  ) => (
    <section>
      <h4 className="px-1 pb-1.5 pt-4 text-[14px] font-extrabold text-white">
        {title}
        {count !== undefined && (
          <span className="ml-1.5 font-semibold text-white/60">{count}</span>
        )}
      </h4>
      {rows}
    </section>
  );

  const searchResults = () => {
    const nothing =
      mineShown.length === 0 &&
      builtinShown.length === 0 &&
      communityView === 'ready' &&
      isCommunityFresh &&
      community.length === 0;

    if (nothing) {
      return (
        <div className="flex flex-col items-center gap-4 px-4 py-10 text-center">
          <p className="max-w-[40ch] text-[14px] font-semibold leading-[1.5] text-white/75 text-balance">
            {t('noMatches', { search: search.trim() })}
          </p>
          {uploadButton}
        </div>
      );
    }

    return (
      <>
        {mineShown.length > 0 &&
          group(
            tWidgets('library.yours'),
            mineShown.length,
            mineShown.map(mineRow),
          )}
        {builtinShown.length > 0 &&
          group(
            t('builtin'),
            builtinShown.length,
            builtinShown.map(builtinRow),
          )}
        {(communityView !== 'ready' || community.length > 0) &&
          group(
            tWidgets('community'),
            isCommunityFresh ? communityTotal : undefined,
            communityList(),
          )}
      </>
    );
  };

  // One stop for Tab in a radio group: the picked font, else the first.
  useLayoutEffect(() => {
    if (mode !== 'try') return;

    const radios = Array.from(
      listRef.current?.querySelectorAll<HTMLElement>('[role="radio"]') ?? [],
    );
    const stop =
      radios.find((r) => r.getAttribute('aria-checked') === 'true') ??
      radios[0];

    radios.forEach((r) => {
      r.tabIndex = r === stop ? 0 : -1;
    });
  });

  /** The arrows move the pick, so fonts can be tried without the mouse. */
  const onListKeyDown = (e: React.KeyboardEvent) => {
    const target = e.target as HTMLElement;

    if (mode !== 'try' || target.getAttribute('role') !== 'radio') return;

    const step =
      e.key === 'ArrowDown' || e.key === 'ArrowRight'
        ? 1
        : e.key === 'ArrowUp' || e.key === 'ArrowLeft'
        ? -1
        : 0;

    if (!step) return;
    e.preventDefault();

    const radios = Array.from(
      e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]'),
    );
    const next = radios[radios.indexOf(target) + step];

    if (!next) return;
    next.focus({ preventScroll: true });
    next.scrollIntoView({ block: 'nearest' });
    next.click();
  };

  const places: { value: FontPlace; name: string; count?: number }[] = [
    {
      value: 'yours',
      name: tWidgets('library.yours'),
      count: mine.length || undefined,
    },
    { value: 'builtin', name: t('builtin'), count: BUILTINS.length },
    { value: 'community', name: tWidgets('community'), count: communityTotal },
  ];

  const menuItems = (): AnchoredMenuEntry[] => {
    if (!menu) return [];

    const { font } = menu;

    if (menu.place === 'yours') {
      return [
        {
          label: t('edit'),
          icon: <Pencil className="size-4" aria-hidden />,
          onClick: () => onEdit(font),
        },
        {
          label: font.isPublic ? t('makePrivate') : t('share'),
          icon: font.isPublic ? (
            <Lock className="size-4" aria-hidden />
          ) : (
            <Globe className="size-4" aria-hidden />
          ),
          disabled: offline,
          onClick: () => actions.setShared(font, !font.isPublic),
        },
        {
          label: t('delete'),
          icon: <Trash2 className="size-4" aria-hidden />,
          variant: 'danger',
          disabled: offline,
          onClick: () => actions.remove(font),
        },
      ];
    }

    const { creator } = font;
    const items: AnchoredMenuEntry[] = [];

    // A font many fans shared has no one creator to show.
    if (creator && (font.sharedByCount ?? 1) === 1) {
      items.push({
        label: t('viewProfile', { name: creator.name || creator.username }),
        icon: <User className="size-4" aria-hidden />,
        onClick: () => setSelectedProfileUser(creator),
      });
    }
    if (font.userId !== user?._id) {
      items.push({
        label: tModeration('report'),
        icon: <Flag className="size-4" aria-hidden />,
        onClick: () =>
          openReportDialog({
            type: 'font',
            id: font._id,
            name: font.name,
            creator,
            dataTheme,
          }),
      });
    }

    return items;
  };

  return (
    <div className="dp-fonts">
      <div className="flex gap-2">
        <LibrarySearchField
          value={search}
          onChange={setSearch}
          placeholder={t('search')}
        />
        <Button
          variant="surface"
          size="lg"
          className="dp-fonts-upload flex-none"
          onClick={onUpload}
          disabled={offline}
          aria-label={t('upload')}
          Icon={<Upload className="size-[18px]" aria-hidden />}
        >
          <span className="dp-fonts-upload-label">{t('upload')}</span>
        </Button>
      </div>

      {!isSearching && (
        <div
          ref={placesRef}
          className="dp-fonts-places"
          {...fitStepAttributes(PLACES_STEPS[placesStep])}
        >
          <span id={labelId} className="sr-only">
            {t('title')}
          </span>
          <SegmentedTabs
            className="flex"
            tabs={places.map(({ value: tab, name, count }) => ({
              value: tab,
              label: (
                <>
                  {name}
                  {count !== undefined && (
                    <small className="dp-fonts-count">{count}</small>
                  )}
                </>
              ),
            }))}
            value={place}
            onChange={setChosenPlace}
            ariaLabelledBy={labelId}
            panelId={() => listId}
          />
          {place === 'community' && (
            <button
              ref={setSortAnchor}
              type="button"
              aria-haspopup="menu"
              aria-expanded={sortOpen}
              aria-label={`${t('sortBy')}: ${t(`sort.${sort}`)}`}
              onClick={() => setSortOpen((open) => !open)}
              className="dp-fonts-sort"
            >
              {t(`sort.${sort}`)}
              <ChevronDown className="size-[15px]" aria-hidden />
            </button>
          )}
        </div>
      )}

      <div
        ref={listRef}
        id={listId}
        {...(mode === 'try'
          ? { role: 'radiogroup', 'aria-label': t('title') }
          : {})}
        onKeyDown={onListKeyDown}
        className="pt-2.5"
      >
        {!isSearching && firstRow}
        {isSearching ? searchResults() : placeList()}
      </div>

      <AnchoredMenu
        open={sortOpen}
        anchor={sortAnchor}
        onClose={() => setSortOpen(false)}
        placement="bottom-end"
        ariaLabel={t('sortBy')}
        items={SORTS.map((option) => ({
          label: t(`sort.${option}`),
          checked: option === sort,
          onClick: () => setSort(option),
          trailing:
            option === sort ? (
              <Check className="size-4 text-accent" aria-hidden />
            ) : undefined,
        }))}
      />
      <AnchoredMenu
        open={!!menu}
        anchor={menu?.anchor ?? null}
        onClose={() => setMenu(null)}
        placement="bottom-end"
        ariaLabel={menu ? t('moreFor', { name: menu.font.name }) : undefined}
        items={menuItems()}
      />
    </div>
  );
};

export default FontBrowser;
