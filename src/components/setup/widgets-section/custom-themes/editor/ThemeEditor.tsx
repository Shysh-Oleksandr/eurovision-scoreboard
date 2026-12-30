'use client';

import { Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useCallback, useMemo, useState } from 'react';

import { BACKGROUND_VIDEO_LINK_PROBLEM_KEYS } from '../BackgroundVideoField';
import ColorOverridesSection from '../ColorOverridesSection';
import type { ThemeDraftMode } from '../draft/model';
import { isUnchangedRemix } from '../draft/payload';
import type { SaveStepError } from '../draft/saveSteps';
import {
  useThemeDraft,
  useThemeDraftActions,
  useThemeDraftStore,
} from '../draft/ThemeDraftProvider';
import FontPreview from '../fonts/FontPreview';
import FontsTab from '../fonts/FontsTab';
import { useFontScreens } from '../fonts/useFontScreens';
import { useThemeFonts } from '../fonts/useThemeFonts';
import { PORTRAIT_BG_LINK_PROBLEM_KEYS } from '../PortraitBackgroundField';
import EditorPreview, { type PlayRequest } from '../preview/EditorPreview';
import {
  type ColorGroupId,
  PREVIEW_VIEW_OF_COLOR_GROUP,
  type PreviewView,
} from '../preview/previewBoardRows';
import { SOUND_MAX_MB } from '../sounds/soundFiles';
import SoundTab from '../sounds/SoundTab';

import AnimationsSection from './AnimationsSection';
import EditorSectionPanel from './EditorSectionPanel';
import HeaderActions from './HeaderActions';
import LookSection from './LookSection';
import RowsSection from './RowsSection';
import { EDITOR_SECTIONS, type EditorSection } from './sections';
import { useDraftEdits } from './useDraftEdits';
import { useEditorKeys } from './useEditorKeys';
import { LiveThemeColors, usePreviewLook } from './usePreviewLook';
import { useSaveTheme } from './useSaveTheme';

import { soundErrorCode } from '@/api/soundLibrary';
import Button from '@/components/common/Button';
import FramedModal from '@/components/common/Modal/FramedModal';
import { toastAxiosError } from '@/helpers/parseAxiosError';
import { toast } from '@/helpers/toast';
import { useConfirmModalClose } from '@/hooks/useConfirmModalClose';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useIsOffline } from '@/state/connectivityStore';
import { checkBackgroundVideoLink } from '@/theme/backgroundVideo/backgroundVideoRules';
import { checkPortraitBgLink } from '@/theme/portraitBackground';
import { getThemeForYear } from '@/theme/themes';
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

/** Below it the editor is a phone's: full screen, the sections in a dock. */
const WIDE = '(min-width: 640px)';

interface ThemeEditorProps {
  onClose: () => void;
  /** The theme being edited, or copied. */
  source?: CustomTheme;
  mode: ThemeDraftMode;
}

/** The theme editor's window: the header, the open section and the preview. */
const ThemeEditor: React.FC<ThemeEditorProps> = ({ onClose, source, mode }) => {
  const t = useTranslations();
  const isWide = useMediaQuery(WIDE);
  const offline = useIsOffline();
  const store = useThemeDraftStore();
  const { set, edit, endGesture } = useDraftEdits();
  const [section, setOpenSection] = useState<EditorSection>('look');
  const [view, setView] = useState<PreviewView>('jury');
  const [colorGroup, setColorGroup] = useState<ColorGroupId>('jury');
  const [nameError, setNameError] = useState<string | null>(null);
  /** The linked video that wouldn't play. */
  const [failedVideoUrl, setFailedVideoUrl] = useState<string | null>(null);
  const [removedSoundUrls, setRemovedSoundUrls] = useState<ReadonlySet<string>>(
    new Set(),
  );
  /** What the preview is asked to play. */
  const [play, setPlay] = useState<PlayRequest | null>(null);
  const fonts = useThemeFonts();
  const fontScreens = useFontScreens();
  const { save, isSaving, videoPercent, remixOf } = useSaveTheme(source, mode);

  const name = useThemeDraft((d) => d.name);
  const sounds = useThemeDraft((d) => d.sounds);
  const baseThemeYear = useThemeDraft((d) => d.baseThemeYear);
  const overrides = useThemeDraft((d) => d.overrides);
  const videoUrl = useThemeDraft((d) => d.backgrounds.video.url.trim());

  const look = usePreviewLook(setFailedVideoUrl);

  const { onClickOutside } = useConfirmModalClose({
    onClose,
    confirmKey: 'close-customize-theme',
    title: t('widgets.themes.confirmCloseCustomizeThemeTitle'),
    description: t('widgets.themes.confirmCloseCustomizeThemeDescription'),
    dataTheme: 'custom-preview',
  });

  const setSection = (next: EditorSection) => {
    setOpenSection(next);
    setView(
      next === 'colors' ? PREVIEW_VIEW_OF_COLOR_GROUP[colorGroup] : 'jury',
    );
  };

  const isFontScreenOpen =
    section === 'fonts' && fontScreens.screen.name !== 'list';

  const showSaveError = ({ step, reason }: SaveStepError) => {
    // The fonts are why: the line under their preview says what to do.
    if (step.kind === 'theme' && fonts.handleSaveError(reason)) {
      fontScreens.back();
      setSection('fonts');

      return;
    }

    const soundErrorKey = SOUND_ERROR_KEYS.get(soundErrorCode(reason));

    if (!soundErrorKey) {
      toastAxiosError(reason, 'Failed to save theme');

      return;
    }
    setSection('sound');
    toast.error(t(`soundLibrary.own.${soundErrorKey}`, { size: SOUND_MAX_MB }));
  };

  const handleSave = async () => {
    const { draft } = store.getState();
    const { portrait, video } = draft.backgrounds;

    if (!draft.name.trim()) {
      setNameError(t('widgets.themes.themeNameIsRequired'));
      setSection('look');

      return;
    }

    const portraitProblem = portrait.file
      ? null
      : checkPortraitBgLink(portrait.url);
    const videoProblem = video.file
      ? null
      : checkBackgroundVideoLink(video.url);

    if (portraitProblem || videoProblem) {
      setSection('look');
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

      return;
    }

    if (remixOf && draft.isPublic && isUnchangedRemix(draft, remixOf)) {
      toast.error(t('widgets.themes.remixNeedsChange'));

      return;
    }

    const result = await save(draft);

    if (result.kind === 'soundsGone') {
      setRemovedSoundUrls(result.urls);
      setSection('sound');
      toast.error(t('soundLibrary.problems.removedSinceOpened'));
    } else if (result.kind === 'failed') {
      showSaveError(result.error);
    } else {
      toast.success(
        t(
          mode === 'edit'
            ? 'widgets.themes.themeUpdatedSuccessfully'
            : 'widgets.themes.themeCreatedSuccessfully',
        ),
      );
      onClose();
    }
  };

  const { undo, redo } = useThemeDraftActions();

  useEditorKeys('.dp-te-box', {
    onUndo: undo,
    onRedo: redo,
    onSave: () => {
      if (!offline && !isSaving && !isFontScreenOpen) void handleSave();
    },
  });

  const tabItems = useMemo(
    () =>
      EDITOR_SECTIONS.map((item) => ({
        ...item,
        label: t(`widgets.themes.editor.sections.${item.value}`),
      })),
    [t],
  );
  // Every change to the animation plays it again, once the changes settle.
  const replayDouze = useCallback(() => {
    setView('jury');
    setPlay((last) => ({ id: (last?.id ?? 0) + 1, points: 12, delayMs: 350 }));
  }, []);

  const preview =
    section === 'fonts' ? (
      <FontPreview
        look={look}
        slot={fonts.slot}
        facts={fonts.facts}
        compact={!isWide}
      />
    ) : (
      <EditorPreview
        look={look}
        isPhone={!isWide}
        view={view}
        onViewChange={setView}
        givesPoints={section !== 'colors'}
        hasStripOnPhone={
          section === 'rows' ||
          (section === 'colors' && colorGroup === 'jurypanel')
        }
        sectionKey={section}
        play={play}
      />
    );
  // Phones: the font's own screens and the list of sounds take the room.
  const hasPreview = isWide || !(isFontScreenOpen || section === 'sound');

  return (
    <FramedModal
      isOpen
      dataTheme="custom-preview"
      // Edit font and Upload font close first.
      onClose={isFontScreenOpen ? fontScreens.back : onClickOutside}
      title={
        <button type="button" className="dp-te-name">
          <span>{name.trim() || t('widgets.themes.newTheme')}</span>
          <Pencil className="size-[15px]" aria-hidden />
        </button>
      }
      tabs={{
        items: tabItems,
        value: section,
        onChange: setSection,
        placement: 'dock',
      }}
      headerEnd={
        isFontScreenOpen ? undefined : <HeaderActions isPhone={!isWide} />
      }
      headerAction={
        isFontScreenOpen ? (
          <Button
            variant="surface"
            className="dp-te-save"
            size="md"
            onClick={fontScreens.back}
          >
            {t(
              fontScreens.screen.name === 'edit'
                ? 'common.done'
                : 'common.cancel',
            )}
          </Button>
        ) : (
          <Button
            variant="cta"
            className="dp-te-save !uppercase"
            size="md"
            onClick={() => void handleSave()}
            isLoading={isSaving}
            disabled={offline}
          >
            {t('common.save')}
          </Button>
        )
      }
      bodyScrolls={false}
      overlayClassName="!z-[1002] dp-te-overlay"
      widthClassName="dp-te-box"
      heightClassName="dp-te-content"
    >
      <LiveThemeColors />
      {/* A drag or a field's typing is one undo step: a new press, or
          leaving the field, starts the next. */}
      <div
        className="dp-te-body"
        onPointerDownCapture={endGesture}
        onBlurCapture={endGesture}
      >
        <div className="dp-te-controls">
          <EditorSectionPanel isOpen={section === 'look'}>
            <LookSection
              nameError={nameError}
              videoLinkFailed={!!videoUrl && videoUrl === failedVideoUrl}
              videoUploadPercent={videoPercent}
            />
          </EditorSectionPanel>
          <EditorSectionPanel isOpen={section === 'rows'}>
            <RowsSection />
          </EditorSectionPanel>
          <EditorSectionPanel isOpen={section === 'colors'}>
            <ColorOverridesSection
              defaultColors={getThemeForYear(baseThemeYear).colors}
              overrides={overrides}
              onChange={(next) => set('overrides', next)}
              initialCategory={colorGroup}
              onCategoryChange={(group) => {
                setColorGroup(group);
                setView(PREVIEW_VIEW_OF_COLOR_GROUP[group]);
              }}
            />
          </EditorSectionPanel>
          <EditorSectionPanel isOpen={section === 'fonts'} isBare>
            <FontsTab
              fonts={fonts}
              screens={fontScreens}
              isShown={section === 'fonts'}
            />
          </EditorSectionPanel>
          <EditorSectionPanel isOpen={section === 'animations'}>
            <AnimationsSection onDouzeChange={replayDouze} />
          </EditorSectionPanel>
          <EditorSectionPanel isOpen={section === 'sound'}>
            <SoundTab
              slots={sounds}
              onChange={(next) =>
                edit((d) => ({
                  ...d,
                  sounds: typeof next === 'function' ? next(d.sounds) : next,
                }))
              }
              baseThemeYear={baseThemeYear}
              removedUrls={removedSoundUrls}
            />
          </EditorSectionPanel>
        </div>
        {hasPreview && <div className="dp-te-preview">{preview}</div>}
      </div>
    </FramedModal>
  );
};

export default ThemeEditor;
