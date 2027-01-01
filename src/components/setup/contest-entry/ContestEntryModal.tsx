'use client';
import { Link2, Trash2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useRef, useState } from 'react';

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

import { Checkbox } from '@/components/common/Checkbox';
import { FieldHint, TextField } from '@/components/common/Field';
import Dialog from '@/components/common/Modal/Dialog';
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
  const tCommon = useTranslations('common');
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

  return (
    <Dialog
      isOpen={!!request}
      onClose={close}
      width={500}
      tall
      title={editing ? t('editTitle') : t('newTitle')}
      text={t('where')}
      action={{
        label: tCommon('save'),
        onClick: save,
        disabled: !hasChanges,
      }}
      lead={
        editing && {
          label: t('remove'),
          icon: <Trash2 className="size-[18px]" />,
          onClick: remove,
          tone: 'danger',
        }
      }
      footStart={
        !editing && (
          <Checkbox
            id="contestEntryAnother"
            label={tCustom('addAnother')}
            checked={addAnother}
            onChange={() => {
              addAnotherPreference = !addAnother;
              setAddAnother(!addAnother);
            }}
          />
        )
      }
    >
      <div className="flex flex-col">
        <EntryRowPreview
          name={trimmed}
          flag={previewFlag}
          placeholder={t('artistPlaceholder')}
        />
        {hasSharedFlag && (
          <div className="mt-2">
            <FieldHint>{t('sharedFlagHint')}</FieldHint>
          </div>
        )}

        <div className="mt-5 flex flex-col gap-2.5">
          <div className="flex items-start gap-2.5">
            <TextField
              id="contestEntryArtist"
              ref={nameRef}
              label={t('artist')}
              value={name}
              onValue={(value) => {
                setName(value);
                if (value.trim()) setNameError(false);
              }}
              error={nameError && t('artistRequired')}
              maxLength={100}
              autoComplete="off"
              className="flex-1"
            />
            <TextField
              id="contestEntryCode"
              label={tCustom('shortCode')}
              value={shortCode}
              onValue={(value) => setShortCode(normalizeShortCode(value))}
              placeholder={suggestShortCode(name)}
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              className="w-[112px] flex-none"
            />
          </div>
          <TextField
            id="contestEntrySong"
            label={t('song')}
            value={song}
            onValue={setSong}
            maxLength={120}
            autoComplete="off"
          />
        </div>

        <section
          aria-labelledby="contestEntryFlag-label"
          className="mt-7 flex flex-col gap-3"
        >
          <h3
            id="contestEntryFlag-label"
            className="text-[15px] font-extrabold leading-[1.3] tracking-[-.01em]"
          >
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
            <div className="relative">
              <TextField
                id="contestEntryLink"
                ref={linkRef}
                label={tCustom('imageLink')}
                type="url"
                inputMode="url"
                value={linkValue}
                onValue={(value) => {
                  setLinkValue(value);
                  setLinkTouched(false);
                }}
                onBlur={() => setLinkTouched(true)}
                placeholder="https://"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                inputClassName="!pr-9"
                hint={tCustom('linkHint')}
                error={linkError}
              />
              <button
                type="button"
                onClick={() => {
                  setLinkOpen(false);
                  setLinkValue('');
                }}
                aria-label={tCustom('removeLink')}
                title={tCustom('removeLink')}
                className="absolute right-2 top-2 grid size-9 place-items-center rounded-lg text-white/60 hover:bg-white/10 hover:text-white"
              >
                <X className="size-4" />
              </button>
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
    </Dialog>
  );
};

export default ContestEntryModal;
