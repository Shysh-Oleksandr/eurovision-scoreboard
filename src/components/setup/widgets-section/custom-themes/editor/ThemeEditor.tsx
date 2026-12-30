'use client';

import { Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useCallback, useMemo, useState } from 'react';

import ColorOverridesSection from '../ColorOverridesSection';
import { isDirty, type ThemeDraftMode } from '../draft/model';
import { isUnchangedRemix } from '../draft/payload';
import {
  useThemeDraft,
  useThemeDraftActions,
  useThemeDraftStore,
} from '../draft/ThemeDraftProvider';
import FontPreview from '../fonts/FontPreview';
import FontsTab from '../fonts/FontsTab';
import { useFontScreens } from '../fonts/useFontScreens';
import { useThemeFonts } from '../fonts/useThemeFonts';
import EditorPreview, { type PlayRequest } from '../preview/EditorPreview';
import {
  type ColorGroupId,
  PREVIEW_VIEW_OF_COLOR_GROUP,
  type PreviewView,
} from '../preview/previewBoardRows';
import SoundTab from '../sounds/SoundTab';

import AnimationsSection from './AnimationsSection';
import CloseDialog from './CloseDialog';
import DetailsDialog from './DetailsDialog';
import EditorNotice from './EditorNotice';
import EditorSectionPanel from './EditorSectionPanel';
import HeaderActions from './HeaderActions';
import LookSection from './LookSection';
import RowsSection from './RowsSection';
import { EDITOR_SECTIONS, type EditorSection } from './sections';
import { useDraftEdits } from './useDraftEdits';
import { useEditorKeys } from './useEditorKeys';
import { useEditorSaving } from './useEditorSaving';
import { LiveThemeColors, usePreviewLook } from './usePreviewLook';

import Button from '@/components/common/Button';
import FramedModal from '@/components/common/Modal/FramedModal';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useSoundTexts } from '@/soundLibrary/useSoundTexts';
import { useIsOffline } from '@/state/connectivityStore';
import { getThemeForYear } from '@/theme/themes';
import type { CustomTheme } from '@/types/customTheme';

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
  /** The linked video that wouldn't play. */
  const [failedVideoUrl, setFailedVideoUrl] = useState<string | null>(null);
  /** What the preview is asked to play. */
  const [play, setPlay] = useState<PlayRequest | null>(null);
  const fonts = useThemeFonts();
  const fontScreens = useFontScreens();

  const name = useThemeDraft((d) => d.name);
  const sounds = useThemeDraft((d) => d.sounds);
  const baseThemeYear = useThemeDraft((d) => d.baseThemeYear);
  const overrides = useThemeDraft((d) => d.overrides);
  const videoUrl = useThemeDraft((d) => d.backgrounds.video.url.trim());

  const look = usePreviewLook(setFailedVideoUrl);

  const setSection = (next: EditorSection) => {
    setOpenSection(next);
    setView(
      next === 'colors' ? PREVIEW_VIEW_OF_COLOR_GROUP[colorGroup] : 'jury',
    );
  };

  const isFontScreenOpen =
    section === 'fonts' && fontScreens.screen.name !== 'list';

  const saving = useEditorSaving({
    source,
    mode,
    fonts,
    openSection: (next) => {
      fontScreens.back();
      setSection(next);
    },
    onSaved: onClose,
  });
  const { isSaving, dialog, failed } = saving;
  const isUnchangedCopy = useThemeDraft(
    (d) =>
      dialog?.kind === 'save' &&
      !dialog.asNew &&
      !!saving.remixOf &&
      isUnchangedRemix(d, saving.remixOf),
  );
  const { momentName } = useSoundTexts();
  const [isClosing, setIsClosing] = useState(false);

  const close = () => {
    const { draft, start } = store.getState();

    if (isSaving) return;
    if (isDirty(draft, start)) setIsClosing(true);
    else onClose();
  };

  const { undo, redo } = useThemeDraftActions();

  useEditorKeys('.dp-te-box', {
    onUndo: undo,
    onRedo: redo,
    onSave: () => {
      if (!offline && !isFontScreenOpen) saving.save();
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
      onClose={isFontScreenOpen ? fontScreens.back : close}
      title={
        <button
          type="button"
          className="dp-te-name"
          title={t('widgets.themes.editor.save.detailsTitle')}
          onClick={saving.openDetails}
        >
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
        isFontScreenOpen ? undefined : (
          <HeaderActions
            isPhone={!isWide}
            onSaveAsNew={
              saving.isExisting && !offline ? saving.openSaveAsNew : undefined
            }
          />
        )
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
            onClick={saving.save}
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
          {failed && (
            <EditorNotice
              isProblem
              text={
                failed.kind === 'sound'
                  ? t('widgets.themes.editor.failed.sound', {
                      sound: momentName(failed.moment),
                    })
                  : t(`widgets.themes.editor.failed.${failed.kind}`)
              }
              action={t('widgets.themes.editor.failed.retry')}
              onAction={saving.save}
              disabled={isSaving || offline}
            />
          )}
          <EditorSectionPanel isOpen={section === 'look'}>
            <LookSection
              hasVideoFailed={!!videoUrl && videoUrl === failedVideoUrl}
              videoPercent={saving.videoPercent}
            />
          </EditorSectionPanel>
          <EditorSectionPanel isOpen={section === 'rows'}>
            <RowsSection look={look} />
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
              removedUrls={saving.removedSoundUrls}
            />
          </EditorSectionPanel>
        </div>
        {hasPreview && <div className="dp-te-preview">{preview}</div>}
      </div>
      {dialog && (
        <DetailsDialog
          key={dialog.kind}
          purpose={dialog.kind}
          details={
            dialog.kind === 'save' && dialog.asNew
              ? // A copy starts private, as from "Duplicate".
                { ...store.getState().draft, isPublic: false }
              : store.getState().draft
          }
          isNameMissing={dialog.kind === 'details' && dialog.isNameMissing}
          isUnchangedCopy={isUnchangedCopy}
          isSaving={isSaving}
          isOffline={offline}
          onClose={() => !isSaving && saving.closeDialog()}
          onSubmit={saving.submitDialog}
        />
      )}
      {isClosing && (
        <CloseDialog onStay={() => setIsClosing(false)} onDiscard={onClose} />
      )}
    </FramedModal>
  );
};

export default ThemeEditor;
