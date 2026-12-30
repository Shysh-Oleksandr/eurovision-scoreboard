import { useTranslations } from 'next-intl';
import { useRef, useState } from 'react';

import { BACKGROUND_VIDEO_LINK_PROBLEM_KEYS } from '../BackgroundVideoField';
import type { ThemeDraft, ThemeDraftMode } from '../draft/model';
import { type SaveStep, type SaveStepError } from '../draft/saveSteps';
import {
  useThemeDraft,
  useThemeDraftActions,
  useThemeDraftStore,
} from '../draft/ThemeDraftProvider';
import type { ThemeFonts } from '../fonts/useThemeFonts';
import { useApplyCustomTheme } from '../hooks/useApplyCustomTheme';
import { PORTRAIT_BG_LINK_PROBLEM_KEYS } from '../PortraitBackgroundField';
import { SOUND_MAX_MB } from '../sounds/soundFiles';

import type { ThemeDetails } from './DetailsDialog';
import type { EditorSection } from './sections';
import { useSaveTheme } from './useSaveTheme';

import { soundErrorCode } from '@/api/soundLibrary';
import { toastAxiosError } from '@/helpers/parseAxiosError';
import { toast } from '@/helpers/toast';
import { checkBackgroundVideoLink } from '@/theme/backgroundVideo/backgroundVideoRules';
import { checkPortraitBgLink } from '@/theme/portraitBackground';
import type { CustomTheme } from '@/types/customTheme';

/** The server's reasons for refusing a sound, as `soundLibrary.own` texts. */
const SOUND_ERROR_KEYS = new Map<
  string | undefined,
  'blocked' | 'pageLink' | 'tooLarge' | 'unsupported'
>([
  ['sound_blocked', 'blocked'],
  ['sound_page_link', 'pageLink'],
  ['sound_too_large', 'tooLarge'],
  ['sound_unsupported', 'unsupported'],
]);

export type SavingDialog =
  /** A new theme's Save, or "Save as a new theme" of a saved one. */
  | { kind: 'save'; asNew: boolean }
  | { kind: 'details'; isNameMissing: boolean };

const fileOf = (draft: ThemeDraft, step: SaveStep) =>
  step.kind === 'theme'
    ? undefined
    : step.kind === 'sound'
    ? draft.sounds[step.moment]?.file
    : draft.backgrounds[step.kind].file;

interface EditorSavingOptions {
  source: CustomTheme | undefined;
  mode: ThemeDraftMode;
  fonts: ThemeFonts;
  /** Shows the section a problem is in. */
  openSection: (section: EditorSection) => void;
  onSaved: () => void;
}

/**
 * The editor's Save: which dialog comes first, what happens when a step
 * fails, and what's said at the end.
 */
export function useEditorSaving({
  source,
  mode,
  fonts,
  openSection,
  onSaved,
}: EditorSavingOptions) {
  const t = useTranslations();
  const store = useThemeDraftStore();
  const { edit, markSaved } = useThemeDraftActions();
  const applyTheme = useApplyCustomTheme();
  const saving = useSaveTheme(source, mode);
  const [dialog, setDialog] = useState<SavingDialog | null>(null);
  const [failedStep, setFailedStep] = useState<SaveStep | null>(null);
  const [removedSoundUrls, setRemovedSoundUrls] = useState<ReadonlySet<string>>(
    new Set(),
  );
  /** Asked once, also for the save that goes on after a failed upload. */
  const appliesRef = useRef(false);
  /** A file that didn't go up, until it does or it's taken away. */
  const failed = useThemeDraft((d) => failedStep && !!fileOf(d, failedStep))
    ? failedStep
    : null;

  const show = (section: EditorSection) => {
    setDialog(null);
    openSection(section);
  };

  /** A link that can't be saved: its field says why too. */
  const hasLinkProblem = ({ backgrounds }: ThemeDraft) => {
    const { portrait, video } = backgrounds;
    const portraitProblem = portrait.file
      ? null
      : checkPortraitBgLink(portrait.url);
    const videoProblem = video.file
      ? null
      : checkBackgroundVideoLink(video.url);

    if (!portraitProblem && !videoProblem) return false;

    show('look');
    toast.error(
      portraitProblem
        ? t(
            `widgets.themes.portraitBackground.${PORTRAIT_BG_LINK_PROBLEM_KEYS[portraitProblem]}`,
          )
        : t(
            `widgets.themes.backgroundVideo.${
              BACKGROUND_VIDEO_LINK_PROBLEM_KEYS[videoProblem!]
            }`,
          ),
    );

    return true;
  };

  const handleFailure = ({ step, progress, reason }: SaveStepError) => {
    const soundErrorKey = SOUND_ERROR_KEYS.get(soundErrorCode(reason));

    if (step.kind !== 'theme') {
      // The theme is there: Save goes on with it.
      setDialog(null);
      setFailedStep(step);
      markSaved(progress);
    } else if (fonts.handleSaveError(reason)) {
      // The fonts are why: the line under their preview says what to do.
      show('fonts');

      return;
    }

    if (soundErrorKey) {
      show('sound');
      toast.error(
        t(`soundLibrary.own.${soundErrorKey}`, { size: SOUND_MAX_MB }),
      );
    } else if (step.kind === 'theme') {
      toastAxiosError(reason, t('widgets.themes.editor.save.failed'));
    }
  };

  const run = async (options: { asNew?: boolean } = {}) => {
    const { draft } = store.getState();

    if (hasLinkProblem(draft)) return;

    setFailedStep(null);

    const result = await saving.save(draft, options);

    if (result.kind === 'failed') {
      handleFailure(result.error);

      return;
    }
    if (result.kind === 'soundsGone') {
      setRemovedSoundUrls(result.urls);
      show('sound');
      toast.error(t('soundLibrary.problems.removedSinceOpened'));

      return;
    }

    const { name } = result.theme;

    if (appliesRef.current) await applyTheme(result.theme, { quiet: true });
    toast.success(
      t(
        appliesRef.current
          ? 'widgets.themes.editor.save.savedAndApplied'
          : 'widgets.themes.editor.save.saved',
        { name },
      ),
    );
    onSaved();
  };

  /** Save in the header, ⌘S and "Try again". */
  const save = () => {
    if (saving.isSaving) return;

    if (!saving.isExisting) setDialog({ kind: 'save', asNew: false });
    else if (!store.getState().draft.name.trim()) {
      setDialog({ kind: 'details', isNameMissing: true });
    } else void run();
  };

  const submitDialog = (
    details: ThemeDetails,
    { apply }: { apply: boolean },
  ) => {
    if (!dialog) return;

    edit((draft) => ({ ...draft, ...details }));
    if (dialog.kind === 'details') {
      setDialog(null);
      if (dialog.isNameMissing) void run();

      return;
    }
    appliesRef.current = apply;
    void run({ asNew: dialog.asNew });
  };

  return {
    ...saving,
    save,
    dialog,
    /** The name in the header. */
    openDetails: () =>
      setDialog(
        saving.isExisting
          ? { kind: 'details', isNameMissing: false }
          : { kind: 'save', asNew: false },
      ),
    openSaveAsNew: () => setDialog({ kind: 'save', asNew: true }),
    closeDialog: () => setDialog(null),
    submitDialog,
    failed,
    removedSoundUrls,
  };
}
