import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useState } from 'react';

import { MIN_SUGGESTED_SOUNDS, officialThemeFor } from './officialTheme';
import type { SoundSuggestionRequest } from './store';
import SuggestDialog, { DIALOG_HINT_CLASS } from './SuggestDialog';
import { useSendSuggestion } from './useSendSuggestion';

import { soundErrorCode } from '@/api/soundLibrary';
import {
  suggestionErrorKey,
  useSoundSuggestionCheckQuery,
} from '@/api/soundSuggestions';
import CustomSelect from '@/components/common/customSelect/CustomSelect';
import {
  ASIA_THEME_OPTIONS,
  JESC_THEME_OPTIONS,
  THEME_OPTIONS,
} from '@/data/data';
import { toast } from '@/helpers/toast';
import { formatSoundLength, soundYearText } from '@/soundLibrary/labels';
import { stopSoundPreview } from '@/soundLibrary/previewPlayer';
import SoundPlayButton from '@/soundLibrary/SoundPlayButton';
import { useSoundTexts } from '@/soundLibrary/useSoundTexts';
import {
  loadOfficialSounds,
  useOfficialSoundsStore,
} from '@/theme/sound/officialSoundsStore';

const GROUPS = [
  { label: 'Eurovision', options: THEME_OPTIONS },
  { label: 'Junior Eurovision', options: JESC_THEME_OPTIONS },
  { label: 'Eurovision Asia', options: ASIA_THEME_OPTIONS },
];
const OPTIONS = GROUPS.flatMap(({ options }) =>
  options.map(({ value }) => ({ value, label: soundYearText(value) })),
);
const LABELLED_GROUPS = GROUPS.map(({ label, options }) => ({
  label,
  options: options.map(({ value }) => ({
    value,
    label: soundYearText(value),
  })),
}));

/** Who has the official theme now. */
const NowLine = ({ themeId }: { themeId: string }) => {
  const t = useTranslations('soundSuggestions.theme');
  const themes = useOfficialSoundsStore((state) => state.themes);

  useEffect(() => {
    void loadOfficialSounds();
  }, []);

  if (!themes) return null;

  const theme = soundYearText(themeId);
  const now = themes[themeId];
  const name = now?.credit?.fans[0]?.username;

  return (
    <p className={`mt-1.5 px-0.5 ${DIALOG_HINT_CLASS}`}>
      {!now
        ? t('silent', { theme })
        : name
        ? t('nowBy', { theme, name })
        : t('nowByFans', { theme })}
    </p>
  );
};

/**
 * A theme's sounds for an official theme: the official theme (from the
 * theme's name), what would be sent, and what doesn't work about it.
 */
const SuggestThemeSounds: React.FC<{
  request: Extract<SoundSuggestionRequest, { kind: 'theme' }>;
}> = ({ request: { theme, officialId } }) => {
  const t = useTranslations('soundSuggestions');
  const tSounds = useTranslations('soundLibrary');
  const { momentName } = useSoundTexts();
  const [themeId, setThemeId] = useState(
    () => officialId ?? officialThemeFor(theme),
  );
  const input = themeId ? { themeId, sourceThemeId: theme._id } : null;
  const check = useSoundSuggestionCheckQuery(input);
  const { send, isSending } = useSendSuggestion();
  const { data } = check;
  const hasEnough = !!data && data.sounds.length >= MIN_SUGGESTED_SOUNDS;

  return (
    <SuggestDialog
      title={t('theme.title')}
      hint={theme.name}
      canAct={!!input && hasEnough}
      isBusy={isSending}
      onAction={() => input && void send(input)}
    >
      <div className="dp-field mt-4 flex min-w-0 flex-col justify-center overflow-hidden rounded-xl">
        <CustomSelect
          variant="combo"
          caption={t('theme.official')}
          ariaLabel={t('theme.official')}
          chevronOnPhone
          options={OPTIONS}
          groups={LABELLED_GROUPS}
          value={themeId}
          onChange={(value) => {
            stopSoundPreview();
            setThemeId(value);
          }}
          id="suggest-official-theme"
        />
      </div>
      {themeId ? (
        <NowLine themeId={themeId} />
      ) : (
        <p className={`mt-1.5 px-0.5 ${DIALOG_HINT_CLASS}`}>
          {t('theme.choose')}
        </p>
      )}
      {check.isLoading && (
        <div
          aria-busy="true"
          className="mt-5 h-[176px] animate-pulse rounded-xl bg-white/[0.05]"
        />
      )}
      {check.error && (
        <p role="alert" className="mt-4 text-[13px] font-semibold">
          {t(`errors.${suggestionErrorKey(soundErrorCode(check.error))}`)}
        </p>
      )}
      {data && (
        <>
          <h3 className="mb-1.5 mt-[18px] text-[13px] font-bold text-white/70">
            {tSounds('sets.count', { count: data.sounds.length })}
          </h3>
          <ul className="grid grid-cols-2 gap-x-3.5 gap-y-0.5">
            {data.sounds.map(({ moment, url, durationMs }) => (
              <li
                key={moment}
                className="flex min-h-[48px] min-w-0 items-center gap-2.5 text-[12.5px] font-bold leading-tight 2cols:min-h-[42px]"
              >
                <SoundPlayButton
                  small
                  previewId={`suggest:${moment}`}
                  source={url}
                  label={tSounds('play', { name: momentName(moment) })}
                  onError={() => toast.error(tSounds('playFailed'))}
                />
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  {momentName(moment)}
                  {durationMs !== undefined && (
                    <span className="block text-[12px] font-semibold tabular-nums text-white/70">
                      {formatSoundLength(durationMs)}
                    </span>
                  )}
                </span>
              </li>
            ))}
          </ul>
          {data.warnings.map(({ moment, loudestMs }) => (
            <p
              key={moment}
              className="mt-3 flex gap-2.5 text-[13px] font-semibold leading-[1.45]"
            >
              <TriangleAlert
                className="mt-px size-[18px] flex-none text-accent"
                aria-hidden="true"
              />
              {t('theme.late', {
                moment: momentName(moment),
                seconds: Math.round(loudestMs / 1000),
              })}
            </p>
          ))}
          {data.leftOut.length > 0 && (
            <p className={`mt-3 ${DIALOG_HINT_CLASS}`}>
              {t('theme.leftOut', {
                count: data.leftOut.length,
                moments: data.leftOut.map(momentName).join(', '),
              })}
            </p>
          )}
          {!hasEnough && (
            <p role="alert" className="mt-3 text-[13px] font-semibold">
              {t('errors.tooFew')}
            </p>
          )}
          <p
            className={`mt-4 border-t border-[var(--hair)] pt-3.5 ${DIALOG_HINT_CLASS}`}
          >
            {data.credit.isYours || !data.credit.username
              ? t('theme.consent')
              : t('theme.consentCopied', { name: data.credit.username })}
          </p>
        </>
      )}
    </SuggestDialog>
  );
};

export default SuggestThemeSounds;
