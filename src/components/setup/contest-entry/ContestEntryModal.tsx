'use client';
import { Check, Link2, Trash2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useRef, useState } from 'react';

import EntryActionBar from '../custom-entry/EntryActionBar';
import EntryRowPreview from '../custom-entry/EntryRowPreview';
import FlagPicker, { FlagTab } from '../custom-entry/FlagPicker';
import {
  isCountryFlag,
  isImageLink,
  isPresetFlag,
  toPickerFlag,
} from '../custom-entry/flags';
import { poolList } from '../hub/lineup/listIds';
import { IMPORTED_CATEGORY } from '../hub/lineup/useLineupModel';
import { useSetupUiStore } from '../hub/state/setupUiStore';

import Button from '@/components/common/Button';
import Modal from '@/components/common/Modal/Modal';
import { Input } from '@/components/Input';
import {
  normalizeShortCode,
  suggestShortCode,
} from '@/data/countries/shortCodes';
import { getFlagPath } from '@/helpers/getFlagPath';
import { useConfirmation } from '@/hooks/useConfirmation';
import { CountryAssignmentGroup } from '@/models';
import { useOpenNationalFinalCountry } from '@/seasons/seasonStore';
import { sharesOneFlag } from '@/sharedFlag/sharesOneFlag';
import {
  addContestEntry,
  removeContestEntry,
  updateContestEntry,
} from '@/state/contestEntries';
import {
  closeContestEntryEditor,
  useContestEntryEditorStore,
} from '@/state/contestEntryEditorStore';
import { useCountriesStore } from '@/state/countriesStore';
import { useGeneralStore } from '@/state/generalStore';

const ERROR_TEXT =
  'text-[12.25px] leading-snug text-balance text-[color:var(--badge-red-ink)]';

/** A contest's own entries take no uploads (ADR 0002). */
const TABS: readonly FlagTab[] = ['presets', 'countries'];

/** "Add another" stays on for the rest of the session once it's on. */
let addAnotherPreference = false;

/**
 * A contest's own entry (ADR 0002: a national final's): the artist as the
 * board row's name, the song as its second line, and a flag that is the
 * country's (the default), a preset or an image link. It changes the open
 * contest only: nothing reaches the account's custom entries.
 */
const ContestEntryModal: React.FC = () => {
  const t = useTranslations('contestEntries');
  const tCustom = useTranslations('setup.customCountryModal');
  const { confirm } = useConfirmation();
  const request = useContestEntryEditorStore((state) => state.request);
  const finalCountry = useOpenNationalFinalCountry();
  const hostingCountry = useGeneralStore(
    (state) => state.settings.hostingCountryCode,
  );
  const editing = useGeneralStore((state) =>
    request?.code
      ? state.importedCustomEntries.find((e) => e.code === request.code)
      : undefined,
  );
  const savedSong = useCountriesStore((state) =>
    request?.code ? state.contestSongs[request.code]?.song ?? '' : '',
  );

  const defaultFlag = getFlagPath(
    finalCountry ??
      (hostingCountry && !hostingCountry.startsWith('custom-')
        ? hostingCountry
        : 'ww'),
  );
  const initialFlag = editing ? toPickerFlag(editing.flag) : defaultFlag;
  const initialIsLink =
    !!editing && !isPresetFlag(initialFlag) && !isCountryFlag(initialFlag);

  const [name, setName] = useState(editing?.name ?? '');
  const [song, setSong] = useState(savedSong);
  const [shortCode, setShortCode] = useState(editing?.shortCode ?? '');
  const [flag, setFlag] = useState(initialIsLink ? defaultFlag : initialFlag);
  const [tab, setTab] = useState<FlagTab>(
    isPresetFlag(initialFlag) ? 'presets' : 'countries',
  );
  const [linkOpen, setLinkOpen] = useState(initialIsLink);
  const [linkValue, setLinkValue] = useState(initialIsLink ? initialFlag : '');
  const [linkTouched, setLinkTouched] = useState(false);
  const [brokenLink, setBrokenLink] = useState<string | null>(null);
  const [nameError, setNameError] = useState(false);
  const [addAnother, setAddAnother] = useState(addAnotherPreference);
  const nameRef = useRef<HTMLInputElement>(null);
  const linkRef = useRef<HTMLInputElement>(null);

  const trimmed = name.trim();
  const linkUrl = linkOpen ? linkValue.trim() : '';
  const usesLink = !!linkUrl;
  const linkIsValid = isImageLink(linkUrl);
  const chosenFlag = usesLink ? linkUrl : flag;
  // The scoreboard leaves this flag out: every entry has it.
  const hasSharedFlag = useCountriesStore((state) =>
    sharesOneFlag(
      state
        .getAllCountries()
        .filter(
          ({ code }) =>
            state.eventAssignments[code] &&
            state.eventAssignments[code] !==
              CountryAssignmentGroup.NOT_PARTICIPATING,
        ),
    ),
  );
  const previewFlag = usesLink && !linkIsValid ? flag : chosenFlag;
  const linkError =
    !usesLink || !linkTouched
      ? null
      : !linkIsValid
      ? tCustom('linkInvalid')
      : brokenLink === linkUrl
      ? tCustom('linkBroken')
      : null;
  const hasChanges = editing
    ? trimmed !== editing.name ||
      song.trim() !== savedSong ||
      shortCode !== (editing.shortCode ?? '') ||
      chosenFlag !== initialFlag
    : trimmed !== '';

  const close = () => closeContestEntryEditor();

  const startNext = () => {
    setName('');
    setSong('');
    setShortCode('');
    setNameError(false);
    nameRef.current?.focus();
  };

  const save = () => {
    if (!trimmed) {
      setNameError(true);
      nameRef.current?.focus();

      return;
    }
    if (usesLink && (!linkIsValid || brokenLink === linkUrl)) {
      setLinkTouched(true);
      linkRef.current?.focus();

      return;
    }
    const fields = {
      name: trimmed,
      flag: chosenFlag,
      song: song.trim(),
      ...(shortCode ? { shortCode } : {}),
    };

    if (editing) {
      updateContestEntry(editing.code, fields);
      close();

      return;
    }
    addContestEntry(fields);
    // It waits in the pool: this contest's entries, open.
    useSetupUiStore.getState().setExpanded(poolList(IMPORTED_CATEGORY), true);
    if (addAnother) startNext();
    else close();
  };

  const remove = () => {
    if (!editing) return;
    confirm({
      key: 'remove-contest-entry',
      alwaysAsk: true,
      title: t('removeTitle', { name: editing.name }),
      description: t('removeBody'),
      confirmText: t('remove'),
      onConfirm: () => {
        removeContestEntry(editing.code);
        close();
      },
    });
  };

  const leading = editing ? (
    <Button
      variant="surface"
      size="lg"
      className="dp-act--quiet dp-act--danger -ml-2.5"
      Icon={<Trash2 className="size-[18px]" />}
      onClick={remove}
      aria-label={t('remove')}
    >
      <span className="dp-entry-bar-label">{t('remove')}</span>
    </Button>
  ) : (
    <button
      type="button"
      aria-pressed={addAnother}
      onClick={() => {
        addAnotherPreference = !addAnother;
        setAddAnother(!addAnother);
      }}
      className="flex items-center gap-2 h-[46px] -ml-2.5 px-2.5 rounded-xl text-[13px] font-bold whitespace-nowrap text-white/80 hover:text-white hover:bg-white/[.08] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
    >
      <span
        className={`dp-check ${
          addAnother ? 'is-on' : ''
        } w-[17px] h-[17px] rounded-[5px] grid place-items-center flex-none`}
        aria-hidden="true"
      >
        <Check className="size-3" strokeWidth={3} />
      </span>
      {tCustom('addAnother')}
    </button>
  );

  return (
    <Modal
      isOpen={!!request}
      onClose={close}
      overlayClassName="!z-[1001]"
      containerClassName="!w-[min(100%,500px)]"
      contentClassName="text-white narrow-scrollbar dp-flat"
      fullScreenOnPhone
      ariaLabelledBy="contestEntry-title"
      bottomContent={
        <EntryActionBar
          leading={leading}
          onCancel={close}
          onSave={save}
          isSaving={false}
          saveDisabled={!hasChanges}
        />
      }
    >
      <div className="flex flex-col">
        <h2 id="contestEntry-title" className="text-[21px] font-bold">
          {editing ? t('editTitle') : t('newTitle')}
        </h2>
        <p className="mt-1.5 mb-4 text-[13px] font-semibold leading-snug text-white/70 text-balance">
          {t('where')}
        </p>

        <EntryRowPreview
          name={trimmed}
          flag={previewFlag}
          placeholder={t('artistPlaceholder')}
        />
        {hasSharedFlag && (
          <p className="mt-2 text-[12.5px] font-semibold leading-snug text-white/70 text-balance">
            {t('sharedFlagHint')}
          </p>
        )}

        <form
          className="mt-6 flex flex-col gap-2"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="flex items-end gap-2.5">
            <div className="flex flex-col gap-2 flex-1 min-w-0">
              <label htmlFor="contestEntryArtist" className="font-medium">
                {t('artist')}
              </label>
              <Input
                id="contestEntryArtist"
                ref={nameRef}
                type="text"
                value={name}
                maxLength={100}
                autoComplete="off"
                onChange={(e) => {
                  setName(e.target.value);
                  if (e.target.value.trim()) setNameError(false);
                }}
                aria-invalid={nameError || undefined}
                aria-describedby={
                  nameError ? 'contestEntryArtist-error' : undefined
                }
                className="h-[42px]"
              />
            </div>
            <div className="flex flex-col gap-2 flex-none w-[91px]">
              <label htmlFor="contestEntryCode" className="font-medium">
                {tCustom('shortCode')}
              </label>
              <Input
                id="contestEntryCode"
                type="text"
                value={shortCode}
                onChange={(e) =>
                  setShortCode(normalizeShortCode(e.target.value))
                }
                placeholder={suggestShortCode(name)}
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
                className="h-[42px] font-semibold tracking-wider placeholder:font-normal"
              />
            </div>
          </div>
          {nameError && (
            <span id="contestEntryArtist-error" className={ERROR_TEXT}>
              {t('artistRequired')}
            </span>
          )}
          <label htmlFor="contestEntrySong" className="mt-3 font-medium">
            {t('song')}
          </label>
          <Input
            id="contestEntrySong"
            type="text"
            value={song}
            maxLength={120}
            autoComplete="off"
            onChange={(e) => setSong(e.target.value)}
            className="h-[42px]"
          />
          {/* Enter in a field saves. */}
          <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
        </form>

        <section
          aria-labelledby="contestEntryFlag-label"
          className="mt-7 flex flex-col gap-3"
        >
          <h3 id="contestEntryFlag-label" className="font-medium">
            {tCustom('flag')}
          </h3>
          <FlagPicker
            tab={tab}
            onTabChange={setTab}
            tabs={TABS}
            selected={usesLink ? null : flag}
            onPick={(next) => {
              setFlag(next);
              setLinkOpen(false);
              setLinkValue('');
            }}
            yourFlags={[]}
            staged={null}
          />
          {linkOpen ? (
            <div className="flex flex-col gap-2">
              <label htmlFor="contestEntryLink" className="font-medium">
                {tCustom('imageLink')}
              </label>
              <div className="relative">
                <Input
                  id="contestEntryLink"
                  ref={linkRef}
                  type="url"
                  inputMode="url"
                  value={linkValue}
                  onChange={(e) => {
                    setLinkValue(e.target.value);
                    setLinkTouched(false);
                  }}
                  onBlur={() => setLinkTouched(true)}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
                    e.preventDefault();
                    save();
                  }}
                  placeholder="https://"
                  autoComplete="off"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-invalid={linkError ? true : undefined}
                  className="h-[42px] !pr-[42px]"
                />
                <button
                  type="button"
                  onClick={() => {
                    setLinkOpen(false);
                    setLinkValue('');
                  }}
                  aria-label={tCustom('removeLink')}
                  title={tCustom('removeLink')}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-[31.5px] h-[31.5px] grid place-items-center rounded-lg text-white/60 hover:text-white hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                >
                  <X className="size-4" />
                </button>
              </div>
              <span
                className={
                  linkError
                    ? ERROR_TEXT
                    : 'text-white/60 text-[12.25px] leading-snug text-balance'
                }
              >
                {linkError ?? tCustom('linkHint')}
              </span>
              {usesLink && linkIsValid && (
                // Finds out whether the link is an image the board can draw.
                <img
                  key={linkUrl}
                  src={linkUrl}
                  alt=""
                  hidden
                  onLoad={() =>
                    setBrokenLink((b) => (b === linkUrl ? null : b))
                  }
                  onError={() => setBrokenLink(linkUrl)}
                />
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setLinkOpen(true);
                requestAnimationFrame(() => linkRef.current?.focus());
              }}
              className="self-start flex items-center gap-2 -ml-2 px-2 py-1.5 rounded-lg text-[13px] font-bold text-white/70 hover:text-white hover:bg-white/[.08] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
              <Link2 className="size-4" aria-hidden="true" />
              {tCustom('useImageLink')}
            </button>
          )}
        </section>
      </div>
    </Modal>
  );
};

export default ContestEntryModal;
