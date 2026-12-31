'use client';

import { Pencil } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import AnimationsSection from '../animations/AnimationsSection';
import { type ColorTarget, pairOf, viewOf } from '../colors/boardColors';
import ColorsSection from '../colors/ColorsSection';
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
import type { PreviewView } from '../preview/previewBoardRows';
import SoundTab from '../sounds/SoundTab';

import CloseDialog from './CloseDialog';
import DetailsDialog from './DetailsDialog';
import DraftNotice, { type RestoredDraft } from './DraftNotice';
import EditorNotice from './EditorNotice';
import EditorSectionPanel from './EditorSectionPanel';
import HeaderActions from './HeaderActions';
import LookSection from './LookSection';
import { PreviewLookProvider } from './PreviewLook';
import RowsSection from './RowsSection';
import { EDITOR_SECTIONS, type EditorSection } from './sections';
import { useDraftEdits } from './useDraftEdits';
import { useDraftKeeper } from './useDraftKeeper';
import { LiveThemeColors } from './useDraftLook';
import { useEditorKeys } from './useEditorKeys';
import { useEditorSaving } from './useEditorSaving';

import Button from '@/components/common/Button';
import FramedModal from '@/components/common/Modal/FramedModal';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { playHaptic } from '@/native/haptics';
import { useSoundTexts } from '@/soundLibrary/useSoundTexts';
import { useIsOffline } from '@/state/connectivityStore';
import type { CustomTheme } from '@/types/customTheme';

/** Below it the editor is a phone's: full screen, the sections in a dock. */
const WIDE = '(min-width: 640px)';
/** A phone on its side: Redo is in the menu there too. */
const TALL = '(min-height: 521px)';

/** The keyboard starts in the window, not in the library behind it. */
function FocusWindow(): null {
  useEffect(() => {
    const box = document.querySelector<HTMLElement>('.dp-te-box');

    if (!box || box.contains(document.activeElement)) return;
    box.tabIndex = -1;
    box.focus({ preventScroll: true });
  }, []);

  return null;
}

interface ThemeEditorProps {
  onClose: () => void;
  /** The theme being edited, or copied. */
  source?: CustomTheme;
  mode: ThemeDraftMode;
  /** What its draft on the device belongs to until a save makes a theme. */
  draftSubject: string;
  /** The draft it opened with. */
  restored: RestoredDraft | null;
}

/** The theme editor's window: the header, the open section and the preview. */
const ThemeEditor: React.FC<ThemeEditorProps> = ({
  onClose,
  source,
  mode,
  draftSubject,
  restored,
}) => {
  const t = useTranslations();
  const isWide = useMediaQuery(WIDE);
  const isTall = useMediaQuery(TALL);
  const offline = useIsOffline();
  const store = useThemeDraftStore();
  const { edit, endGesture } = useDraftEdits();
  const [section, setOpenSection] = useState<EditorSection>('look');
  const [view, setView] = useState<PreviewView>('jury');
  /** The part being coloured in Colors. */
  const [colorTarget, setColorTarget] = useState<ColorTarget | null>(null);
  /** The linked video that wouldn't play. */
  const [failedVideoUrl, setFailedVideoUrl] = useState<string | null>(null);
  /** What the preview is asked to play. */
  const [play, setPlay] = useState<PlayRequest | null>(null);
  const fonts = useThemeFonts();
  const fontScreens = useFontScreens();

  const name = useThemeDraft((d) => d.name);
  const sounds = useThemeDraft((d) => d.sounds);
  const baseThemeYear = useThemeDraft((d) => d.baseThemeYear);
  const videoUrl = useThemeDraft((d) => d.backgrounds.video.url.trim());

  const openColor = useCallback((target: ColorTarget | null) => {
    setColorTarget(target);
    if (target) setView((current) => viewOf(target) ?? current);
  }, []);
  const setSection = (next: EditorSection) => {
    setOpenSection(next);
    setView(
      (next === 'colors' && colorTarget && viewOf(colorTarget)) || 'jury',
    );
  };
  // Another part keeps what's being changed: its background, or its text.
  const pickColorOnBoard = useCallback((target: ColorTarget) => {
    playHaptic({ id: 'selection' });
    setColorTarget((current) => {
      const channel =
        current && current.kind !== 'palette' ? current.channel : 0;

      return target.kind !== 'palette' && pairOf(target)?.[channel]
        ? { ...target, channel }
        : target;
    });
    setView((current) => viewOf(target) ?? current);
  }, []);
  const picking = useMemo(
    () => ({ target: colorTarget, onPick: pickColorOnBoard }),
    [colorTarget, pickColorOnBoard],
  );

  const isFontScreenOpen =
    section === 'fonts' && fontScreens.screen.name !== 'list';

  const keeperRef = useRef<ReturnType<typeof useDraftKeeper> | null>(null);
  const saving = useEditorSaving({
    source,
    mode,
    fonts,
    openSection: (next) => {
      fontScreens.back();
      setSection(next);
    },
    onSaved: () => {
      keeperRef.current?.discard();
      onClose();
    },
  });
  const { isSaving, dialog, failed } = saving;
  const keeper = useDraftKeeper(saving.themeId ?? draftSubject);

  useEffect(() => {
    keeperRef.current = keeper;
  }, [keeper]);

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
    if (isDirty(draft, start)) {
      setIsClosing(true);

      return;
    }
    keeper.discard();
    onClose();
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
  const playPoints = useCallback((points: number, delayMs = 0) => {
    setView('jury');
    setPlay((last) => ({ id: (last?.id ?? 0) + 1, points, delayMs }));
  }, []);

  const preview =
    section === 'fonts' ? (
      <FontPreview slot={fonts.slot} facts={fonts.facts} compact={!isWide} />
    ) : (
      <EditorPreview
        isPhone={!isWide}
        view={view}
        onViewChange={setView}
        givesPoints={section !== 'colors'}
        picking={section === 'colors' ? picking : undefined}
        hasStripOnPhone={
          section === 'rows' ||
          (section === 'colors' &&
            colorTarget?.kind === 'extra' &&
            colorTarget.id.startsWith('strip'))
        }
        sectionKey={section}
        play={play}
        sounds={section === 'sound' ? sounds : undefined}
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
            isPhone={!isWide || !isTall}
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
      <FocusWindow />
      <PreviewLookProvider onBackgroundVideoError={setFailedVideoUrl}>
        {/* A drag or a field's typing is one undo step: a new press, or
          leaving the field, starts the next. */}
        <div
          className="dp-te-body"
          onPointerDownCapture={endGesture}
          onBlurCapture={endGesture}
        >
          <div className="dp-te-controls">
            {restored && !failed && (
              <DraftNotice restored={restored} disabled={isSaving} />
            )}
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
              <RowsSection />
            </EditorSectionPanel>
            <EditorSectionPanel isOpen={section === 'colors'}>
              <ColorsSection
                target={colorTarget}
                onTarget={openColor}
                isPhone={!isWide}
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
              <AnimationsSection isPhone={!isWide} onPlay={playPoints} />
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
      </PreviewLookProvider>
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
        <CloseDialog
          isNew={!source && !saving.isExisting}
          canKeep={keeper.canKeep}
          onKeep={async () => {
            const isKept = await keeper.keep();

            if (isKept) onClose();

            return isKept;
          }}
          onStay={() => setIsClosing(false)}
          onDiscard={() => {
            keeper.discard();
            onClose();
          }}
        />
      )}
    </FramedModal>
  );
};

export default ThemeEditor;
