import { useTranslations } from 'next-intl';
import React, { useCallback, useEffect, useMemo, useState } from 'react';

import { useQueryClient } from '@tanstack/react-query';

import BackgroundVideoField, {
  BACKGROUND_VIDEO_LINK_PROBLEM_KEYS,
} from './BackgroundVideoField';
import ColorOverridesSection from './ColorOverridesSection';
import DouzeOptionsSection from './DouzeOptionsSection';
import {
  activeDouzeOptions,
  type BackgroundSlot,
  changeBase,
  draftFromTheme,
  type DraftMedia,
  type ThemeDraft,
  type ThemeOptionKey,
  type ThemeOptions,
} from './draft/model';
import { isUnchangedRemix, themePayload } from './draft/payload';
import { createThemeDraftStore } from './draft/store';
import {
  ThemeDraftProvider,
  useThemeDraft,
  useThemeDraftActions,
  useThemeDraftStore,
} from './draft/ThemeDraftProvider';
import FontPreview from './fonts/FontPreview';
import FontScreenFooter from './fonts/FontScreenFooter';
import FontsTab from './fonts/FontsTab';
import { useFontScreens } from './fonts/useFontScreens';
import { useThemeFonts } from './fonts/useThemeFonts';
import InterfaceColorSliders, { type HsvaValue } from './InterfaceColorSliders';
import PortraitBackgroundField, {
  PORTRAIT_BG_LINK_PROBLEM_KEYS,
} from './PortraitBackgroundField';
import type { ColorGroupId } from './previewBoardRows';
import { SOUND_MAX_MB } from './sounds/soundFiles';
import { picksGoneFromLibrary, uploadedDelaysPatch } from './sounds/soundSlots';
import SoundTab from './sounds/SoundTab';
import ThemeEditorPreview from './ThemeEditorPreview';
import type { ThemePreviewLook } from './ThemePreviewBoard';

import { useRefreshFontsAfterThemeSave } from '@/api/fonts';
import { refetchSoundLibrary, soundErrorCode } from '@/api/soundLibrary';
import {
  useCreateThemeMutation,
  useReportThemeDuplicateMutation,
  useThemeGroupsQuery,
  useUpdateThemeMutation,
  useUploadThemeBackgroundMutation,
  useUploadThemeBackgroundVideoMutation,
  useUploadThemeSoundMutation,
} from '@/api/themes';
import { CheckIcon } from '@/assets/icons/CheckIcon';
import { UndoIcon } from '@/assets/icons/UndoIcon';
import { UploadIcon } from '@/assets/icons/UploadIcon';
import Button from '@/components/common/Button';
import { Checkbox } from '@/components/common/Checkbox';
import CustomSelect from '@/components/common/customSelect/CustomSelect';
import { InputField } from '@/components/common/InputField';
import FramedModal from '@/components/common/Modal/FramedModal';
import ModalBottomContent from '@/components/common/Modal/ModalBottomContent';
import { TextareaField } from '@/components/common/TextareaField';
import { Input } from '@/components/Input';
import {
  ASIA_THEME_OPTIONS,
  JESC_THEME_OPTIONS,
  THEME_OPTIONS,
} from '@/data/data';
import { toastAxiosError } from '@/helpers/parseAxiosError';
import { toast } from '@/helpers/toast';
import { toFixedIfDecimalFloat } from '@/helpers/toFixedIfDecimal';
import { useConfirmModalClose } from '@/hooks/useConfirmModalClose';
import { useDebounce } from '@/hooks/useDebounce';
import { useImageUpload } from '@/hooks/useImageUpload';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useThrottledValue } from '@/hooks/useThrottledValue';
import { useIsOffline } from '@/state/connectivityStore';
import { useGeneralStore } from '@/state/generalStore';
import { useAuthStore } from '@/state/useAuthStore';
import { checkBackgroundVideoLink } from '@/theme/backgroundVideo/backgroundVideoRules';
import { checkPortraitBgLink } from '@/theme/portraitBackground';
import { getThemeForYear } from '@/theme/themes';
import { THEME_SOUND_EVENTS } from '@/theme/themeSoundEvents';
import {
  canShowLastPointsOverFlag,
  DOUZE_POINTS_ANIMATION_MODES,
  LAST_POINTS_POSITIONS,
} from '@/theme/themeSpecifics';
import { applyCustomTheme, getDefaultThemeColors } from '@/theme/themeUtils';
import { FlagShape, LastPointsPosition } from '@/theme/types';
import {
  BoardAnimationMode,
  CustomTheme,
  DouzePointsAnimationMode,
} from '@/types/customTheme';
import { VOTE_INTRO_LOOKS, type VoteIntroLook } from '@/voteIntro/looks';
import { PreviewButton } from '@/voteIntro/PreviewButton';

const ALL_THEME_OPTIONS = [
  ...THEME_OPTIONS,
  ...JESC_THEME_OPTIONS,
  ...ASIA_THEME_OPTIONS,
];

/** The preview's theme: only its colours are ever read. */
const PREVIEW_THEME: CustomTheme = {
  _id: 'preview',
  name: 'Preview',
  userId: 'preview',
  isPublic: false,
  likes: 0,
  saves: 0,
  baseThemeYear: '',
  hue: 0,
  overrides: {},
  createdAt: '',
  updatedAt: '',
};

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

const TAB_ORDER = [
  'identity',
  'look',
  'fonts',
  'visuals',
  'colors',
  'sound',
] as const;

type ThemeTab = (typeof TAB_ORDER)[number];

interface CustomizeThemeModalProps {
  onClose: () => void;
  initialTheme?: CustomTheme;
  isEditMode?: boolean;
}

const ThemeEditor: React.FC<CustomizeThemeModalProps> = ({
  onClose,
  initialTheme,
  isEditMode = false,
}) => {
  const t = useTranslations();

  const { onClickOutside } = useConfirmModalClose({
    onClose,
    confirmKey: 'close-customize-theme',
    title: t('widgets.themes.confirmCloseCustomizeThemeTitle'),
    description: t('widgets.themes.confirmCloseCustomizeThemeDescription'),
    dataTheme: 'custom-preview',
  });

  const applyCustomThemeToStore = useGeneralStore((s) => s.applyCustomTheme);
  const currentCustomTheme = useGeneralStore((s) => s.customTheme);
  const draftStore = useThemeDraftStore();
  const draft = useThemeDraft((d) => d);
  const { edit } = useThemeDraftActions();
  const set = <K extends keyof ThemeDraft>(key: K, value: ThemeDraft[K]) =>
    edit((d) => ({ ...d, [key]: value }));
  const setOption = <K extends ThemeOptionKey>(
    key: K,
    value: ThemeOptions[K],
  ) => edit((d) => ({ ...d, options: { ...d.options, [key]: value } }));
  const setMedia = useCallback(
    (slot: BackgroundSlot, media: Partial<DraftMedia>) =>
      edit((d) => ({
        ...d,
        backgrounds: {
          ...d.backgrounds,
          [slot]: { url: '', file: null, ...media },
        },
      })),
    [edit],
  );
  const {
    name,
    description,
    baseThemeYear,
    hue,
    shadeValue,
    isPublic,
    groupId: themeGroupId,
    overrides,
    douzeOptions,
    sounds: soundSlots,
  } = draft;
  const {
    uppercaseEntryName,
    pointsContainerShape,
    lastPointsPosition,
    flagShape,
    juryActivePointsUnderline,
    isJuryPointsPanelRounded,
    usePointsCountUpAnimation,
    boardAnimationMode,
    douzePointsAnimationMode,
    voteIntroLook,
    roundedCountryContainer,
  } = draft.options;
  const { url: backgroundImageUrl, file: uploadedFile } =
    draft.backgrounds.image;
  const { url: backgroundPortraitUrl, file: portraitFile } =
    draft.backgrounds.portrait;
  const { url: backgroundVideoUrl, file: videoFile } = draft.backgrounds.video;
  // Shown under the Name field (Identity tab) after a save without one.
  const [nameError, setNameError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [videoUploadPercent, setVideoUploadPercent] = useState<number | null>(
    null,
  );
  const [videoLinkFailed, setVideoLinkFailed] = useState(false);
  const fonts = useThemeFonts();
  const fontScreens = useFontScreens();
  const refreshFonts = useRefreshFontsAfterThemeSave();
  /** Bumped by every change to the options: the preview plays the 12 again. */
  const [douzeReplay, setDouzeReplay] = useState(0);
  // What is saved and played: only what the chosen animation offers (the
  // draft keeps the rest, so switching back restores it).
  const playedDouzeOptions = useMemo(() => activeDouzeOptions(draft), [draft]);
  /** Links the last save found gone from the sound library. */
  const [removedSoundUrls, setRemovedSoundUrls] = useState<ReadonlySet<string>>(
    new Set(),
  );
  const [isCheckingSounds, setIsCheckingSounds] = useState(false);
  const queryClient = useQueryClient();
  const { mutateAsync: createTheme, isPending: isCreating } =
    useCreateThemeMutation();
  // Themes save to the account (the strip says why it's off).
  const offline = useIsOffline();
  const { mutateAsync: updateTheme, isPending: isUpdating } =
    useUpdateThemeMutation();
  const { mutateAsync: uploadBackground, isPending: isUploadingBg } =
    useUploadThemeBackgroundMutation();
  const { mutateAsync: uploadThemeSound, isPending: isUploadingSounds } =
    useUploadThemeSoundMutation();
  const { mutateAsync: uploadBackgroundVideo, isPending: isUploadingVideo } =
    useUploadThemeBackgroundVideoMutation();

  // The preview plays a link once typing pauses (not one request per
  // keystroke).
  const debouncedVideoUrl = useDebounce(backgroundVideoUrl.trim(), 500);
  const videoPreviewSrc = videoFile
    ? draftStore.fileUrls.urlOf(videoFile)
    : debouncedVideoUrl && !checkBackgroundVideoLink(debouncedVideoUrl)
    ? debouncedVideoUrl
    : null;
  const { mutateAsync: reportDuplicate } = useReportThemeDuplicateMutation();
  const user = useAuthStore((s) => s.user);

  const { data: themeGroups = [] } = useThemeGroupsQuery(!!user);

  const themeGroupOptions = useMemo(
    () => [
      { value: '', label: t('widgets.themes.groups.noGroup') },
      ...themeGroups.map((g) => ({ value: g._id, label: g.name })),
    ],
    [themeGroups, t],
  );

  const imageUpload = useImageUpload({ maxSizeInMB: 1.5 });
  const portraitUpload = useImageUpload({ maxSizeInMB: 1.5 });

  // Throttle hue/shade/overrides for the live preview. Every preview tick
  // rewrites the theme <style> tag, which invalidates style for the whole
  // document (~10-25ms recalc at 4x mobile CPU) — 10 ticks/s is the budget
  // that keeps a slider drag at 60 fps while the preview still visibly tracks
  // the drag. This must be a *throttle*: the slider/picker components already
  // propagate on a 40 ms throttle (useThrottledEdit), and a debounce fed by a
  // steady stream would keep resetting and never update mid-drag. The editing
  // controls themselves render their live value locally, so they stay at
  // pointer-move fidelity regardless of this interval.
  const debouncedHue = useThrottledValue(hue, 100);
  const debouncedShade = useThrottledValue(shadeValue, 100);
  const debouncedOverrides = useThrottledValue(overrides, 100);
  const debouncedHsva = useMemo(
    () => ({ h: debouncedHue, s: 80, v: debouncedShade, a: 1 }),
    [debouncedHue, debouncedShade],
  );

  // Get default colors for the current base theme and selected HSVA (shade-aware)
  const defaultColors = useMemo(
    () => getDefaultThemeColors(baseThemeYear, debouncedHsva),
    [baseThemeYear, debouncedHsva],
  );

  const hsva = useMemo(
    () => ({ h: hue, s: 80, v: shadeValue, a: 1 }),
    [hue, shadeValue],
  );
  const handleInterfaceColorChange = useCallback(
    (next: HsvaValue) =>
      edit(
        (d) => ({
          ...d,
          hue: toFixedIfDecimalFloat(next.h),
          shadeValue: next.v,
        }),
        { gesture: 'interfaceColor' },
      ),
    [edit],
  );

  // Live preview: the colours, as variables on the editor's own data-theme.
  useEffect(() => {
    applyCustomTheme(
      {
        ...PREVIEW_THEME,
        baseThemeYear,
        hue: debouncedHue,
        shadeValue: debouncedShade,
        overrides: debouncedOverrides,
      },
      true,
    );
  }, [debouncedHue, debouncedShade, baseThemeYear, debouncedOverrides]);

  /**
   * Sounds picked from the library can have left it since the editor opened.
   * True when some have: the Sound tab says which, and nothing is saved.
   */
  const hasRemovedSounds = async () => {
    try {
      const library = await refetchSoundLibrary(queryClient);
      const gone = picksGoneFromLibrary(soundSlots, library);

      if (gone.length === 0) return false;

      setRemovedSoundUrls(new Set(gone.map((e) => soundSlots[e]!.url)));
      changeTab('sound');
      toast.error(t('soundLibrary.problems.removedSinceOpened'));

      return true;
    } catch {
      // The library didn't answer: the save itself will tell.
      return false;
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      setNameError(t('widgets.themes.themeNameIsRequired'));
      changeTab('identity');
      requestAnimationFrame(() =>
        document.getElementById('themeName')?.focus(),
      );

      return;
    }

    const portraitLinkProblem = portraitFile
      ? null
      : checkPortraitBgLink(backgroundPortraitUrl);

    if (portraitLinkProblem) {
      toast.error(
        t(
          `widgets.themes.portraitBackground.${PORTRAIT_BG_LINK_PROBLEM_KEYS[portraitLinkProblem]}`,
        ),
      );

      return;
    }

    const videoLinkProblem = videoFile
      ? null
      : checkBackgroundVideoLink(backgroundVideoUrl);

    if (videoLinkProblem) {
      toast.error(
        t(
          `widgets.themes.backgroundVideo.${BACKGROUND_VIDEO_LINK_PROBLEM_KEYS[videoLinkProblem]}`,
        ),
      );

      return;
    }

    // A "remix" is a brand-new theme created from someone else's theme.
    const isRemix =
      !!initialTheme &&
      !isEditMode &&
      !!user &&
      initialTheme.userId !== user._id;

    // Block publishing a remix that wasn't actually changed — it just clutters
    // the public gallery with duplicates. Saving privately is still allowed.
    if (isRemix && isPublic) {
      if (isUnchangedRemix(draft, initialTheme)) {
        toast.error(t('widgets.themes.remixNeedsChange'));

        return;
      }
    }

    if (Object.values(soundSlots).some((slot) => slot.isPick)) {
      setIsCheckingSounds(true);
      try {
        if (await hasRemovedSounds()) return;
      } finally {
        setIsCheckingSounds(false);
      }
    }

    try {
      if (isEditMode && initialTheme) {
        // Update existing theme
        let updated = await updateTheme({
          id: initialTheme._id,
          ...themePayload(draft, initialTheme),
        });

        // Upload background if provided
        if (uploadedFile) {
          updated = await uploadBackground({
            id: updated._id,
            file: uploadedFile,
          });
        }
        if (portraitFile) {
          updated = await uploadBackground({
            id: updated._id,
            file: portraitFile,
            variant: 'portrait',
          });
        }

        if (videoFile) {
          setVideoUploadPercent(0);
          try {
            updated = await uploadBackgroundVideo({
              id: updated._id,
              file: videoFile,
              onUploadProgress: ({ percent }) => setVideoUploadPercent(percent),
            });
          } finally {
            setVideoUploadPercent(null);
          }
        }

        for (const event of THEME_SOUND_EVENTS) {
          const f = soundSlots[event]?.file;

          if (f) {
            updated = await uploadThemeSound({
              id: updated._id,
              eventId: event,
              file: f,
            });
          }
        }

        const uploadedSoundDelayPatch = uploadedDelaysPatch(
          soundSlots,
          updated.themeSounds,
        );

        if (Object.keys(uploadedSoundDelayPatch).length > 0) {
          updated = await updateTheme({
            id: updated._id,
            themeSounds: uploadedSoundDelayPatch,
          });
        }

        // If we edited the currently applied theme, reapply immediately
        if (currentCustomTheme?._id === updated._id) {
          applyCustomThemeToStore(updated);
        }

        toast.success(t('widgets.themes.themeUpdatedSuccessfully'));
      } else {
        // Create new theme — record remix provenance when copying another's theme.
        let created = await createTheme({
          ...themePayload(draft, null),
          ...(isRemix ? { remixedFrom: initialTheme!._id } : {}),
        });

        // Upload background if provided
        if (uploadedFile) {
          created = await uploadBackground({
            id: created._id,
            file: uploadedFile,
          });
        }
        if (portraitFile) {
          created = await uploadBackground({
            id: created._id,
            file: portraitFile,
            variant: 'portrait',
          });
        }

        if (videoFile) {
          setVideoUploadPercent(0);
          try {
            created = await uploadBackgroundVideo({
              id: created._id,
              file: videoFile,
              onUploadProgress: ({ percent }) => setVideoUploadPercent(percent),
            });
          } finally {
            setVideoUploadPercent(null);
          }
        }

        for (const event of THEME_SOUND_EVENTS) {
          const f = soundSlots[event]?.file;

          if (f) {
            created = await uploadThemeSound({
              id: created._id,
              eventId: event,
              file: f,
            });
          }
        }

        const createdSoundDelayPatch = uploadedDelaysPatch(
          soundSlots,
          created.themeSounds,
        );

        if (Object.keys(createdSoundDelayPatch).length > 0) {
          await updateTheme({
            id: created._id,
            themeSounds: createdSoundDelayPatch,
          });
        }

        // If created from someone else's theme, record duplicate
        if (isRemix) {
          try {
            await reportDuplicate(initialTheme!._id);
          } catch (e) {
            // non-blocking
            console.error(e);
          }
        }

        toast.success(t('widgets.themes.themeCreatedSuccessfully'));
      }

      refreshFonts();
      onClose();
    } catch (error: any) {
      // The fonts are why: the line under their preview says what to do.
      if (fonts.handleSaveError(error)) {
        fontScreens.back();
        changeTab('fonts');

        return;
      }

      const soundErrorKey = SOUND_ERROR_KEYS.get(soundErrorCode(error));

      if (!soundErrorKey) {
        toastAxiosError(error, 'Failed to save theme');
      } else {
        changeTab('sound');
        toast.error(
          t(`soundLibrary.own.${soundErrorKey}`, { size: SOUND_MAX_MB }),
        );
      }
    }
  };

  const handleFileChange = async (file: File | null) => {
    if (!file) return;

    const { isValid, error } = await imageUpload.validateAndSetFile(file);

    if (isValid) {
      setMedia('image', { file });
    } else if (error) {
      toast.error(error);
    }
  };

  const handlePickPortrait = async (file: File) => {
    const { isValid, error } = await portraitUpload.validateAndSetFile(file);

    if (isValid) {
      setMedia('portrait', { file });
    } else if (error) {
      toast.error(error);
    }
  };

  const handlePortraitUrlChange = (url: string) => {
    setMedia('portrait', { url });
  };

  const handleRemovePortrait = () => {
    setMedia('portrait', {});
  };

  // An uploaded video sets the background image to its first frame; another
  // image can still be picked afterwards.
  const handlePickVideo = (file: File, firstFrame: File) => {
    setMedia('video', { file });
    setVideoLinkFailed(false);
    void handleFileChange(firstFrame);
  };

  const handleVideoUrlChange = (url: string) => {
    setMedia('video', { url });
    setVideoLinkFailed(false);
  };

  const handleRemoveVideo = () => {
    setMedia('video', {});
    setVideoLinkFailed(false);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragIn = (e: React.DragEvent) => {
    handleDrag(e);
    if (e.dataTransfer.items && e.dataTransfer.items.length > 0) {
      setIsDragOver(true);
    }
  };

  const handleDragOut = (e: React.DragEvent) => {
    handleDrag(e);
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    handleDrag(e);
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileChange(e.dataTransfer.files[0]);
      e.dataTransfer.clearData();
    }
  };

  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const isSaving =
    isCreating ||
    isUpdating ||
    isUploadingBg ||
    isUploadingSounds ||
    isCheckingSounds ||
    isUploadingVideo;

  const displayBg = uploadedFile
    ? draftStore.fileUrls.urlOf(uploadedFile)
    : backgroundImageUrl;
  const portraitPreviewSrc = portraitFile
    ? draftStore.fileUrls.urlOf(portraitFile)
    : !checkPortraitBgLink(backgroundPortraitUrl)
    ? backgroundPortraitUrl.trim() || null
    : null;

  const [activeTab, setActiveTab] = useState<ThemeTab>('identity');
  // The Colors tab's open group: the preview shows the view that has it.
  const [colorCategory, setColorCategory] = useState<ColorGroupId>('jury');
  // The Fonts tab stays once visited: its list keeps its place and scroll.
  const [wasOnFonts, setWasOnFonts] = useState(false);
  const isWide = useMediaQuery('(min-width: 640px)');
  const isFontScreenOpen =
    activeTab === 'fonts' && fontScreens.screen.name !== 'list';

  if (activeTab === 'fonts' && !wasOnFonts) setWasOnFonts(true);

  const activeTabIndex = TAB_ORDER.indexOf(activeTab);

  const changeTab = (value: ThemeTab) => {
    if (value === activeTab) return;
    setActiveTab(value);
  };

  const tabItems = useMemo(
    () =>
      TAB_ORDER.map((value, index) => ({
        value,
        label: (
          <span className="flex items-center gap-1">
            {index < activeTabIndex && (
              <span className="text-[8px] opacity-70 hidden sm:block">
                <CheckIcon className="w-4 h-4" />
              </span>
            )}
            {t(`widgets.themes.tabs.${value}`)}
          </span>
        ),
      })),
    [activeTabIndex, t],
  );

  const previewLook = useMemo<ThemePreviewLook>(
    () => ({
      baseThemeYear,
      // Throttled like the injected preview vars, so the preview's rows
      // re-render ~10x/s while a swatch is dragged, not on every move.
      overrides: debouncedOverrides,
      fonts: fonts.fonts,
      backgroundImage: displayBg,
      backgroundVideo: videoPreviewSrc,
      onBackgroundVideoError: () => setVideoLinkFailed(true),
      uppercaseEntryName,
      juryActivePointsUnderline,
      pointsContainerShape,
      lastPointsPosition,
      flagShape,
      isJuryPointsPanelRounded,
      usePointsCountUpAnimation,
      roundedCountryContainer,
      douzePointsAnimationMode,
      douzeOptions: playedDouzeOptions,
    }),
    [
      baseThemeYear,
      debouncedOverrides,
      fonts.fonts,
      displayBg,
      videoPreviewSrc,
      uppercaseEntryName,
      juryActivePointsUnderline,
      pointsContainerShape,
      lastPointsPosition,
      flagShape,
      isJuryPointsPanelRounded,
      usePointsCountUpAnimation,
      roundedCountryContainer,
      douzePointsAnimationMode,
      playedDouzeOptions,
    ],
  );

  const preview =
    activeTab === 'fonts' ? (
      <FontPreview
        look={previewLook}
        slot={fonts.slot}
        facts={fonts.facts}
        compact={!isWide}
      />
    ) : (
      <ThemeEditorPreview
        look={previewLook}
        compact={!isWide}
        colorGroup={activeTab === 'colors' ? colorCategory : null}
        showPointsOnPhone={
          activeTab === 'visuals' ||
          (activeTab === 'colors' && colorCategory === 'jurypanel')
        }
        isFoldedAtFirst={activeTab === 'sound'}
        replayDouzeKey={douzeReplay}
      />
    );

  return (
    <FramedModal
      dataTheme="custom-preview"
      isOpen
      // Edit font and Upload font close first.
      onClose={isFontScreenOpen ? fontScreens.back : onClickOutside}
      title={
        isEditMode
          ? t('widgets.themes.editTheme')
          : t('widgets.themes.createTheme')
      }
      tabs={{
        items: tabItems,
        value: activeTab,
        onChange: changeTab,
        placement: 'stack',
      }}
      bodyScrolls={false}
      footer={
        isFontScreenOpen ? (
          <FontScreenFooter screens={fontScreens} />
        ) : (
          <ModalBottomContent
            className="dp-frame-foot"
            onClose={onClose}
            onSave={handleSave}
            isSaving={isSaving}
            saveButtonDisabled={offline}
          />
        )
      }
      overlayClassName="!z-[1002]"
      widthClassName="2cols:!w-[min(100%,1000px)] 2cols:!max-w-[1000px]"
      heightClassName="2cols:!h-[calc(100dvh-240px)] 2cols:!max-h-[720px] 2cols:!min-h-[400px]"
    >
      <div className="flex min-h-0 flex-1 flex-col px-4 pt-3 2cols:px-[22px] 2cols:pt-4">
        {/* Body */}
        <div className="flex flex-col sm:flex-row sm:gap-6 gap-2 flex-1 min-h-0">
          {/* Phones: the preview stays over the scrolling column. */}
          {!isWide && !isFontScreenOpen && (
            <div className="flex-none">{preview}</div>
          )}

          {wasOnFonts && (
            <div
              hidden={activeTab !== 'fonts'}
              className={
                activeTab === 'fonts'
                  ? 'flex min-h-0 min-w-0 flex-1 flex-col'
                  : 'hidden'
              }
            >
              <FontsTab
                fonts={fonts}
                screens={fontScreens}
                isShown={activeTab === 'fonts'}
              />
            </div>
          )}

          {/* Left Column - active tab content */}
          <div
            hidden={activeTab === 'fonts'}
            className={
              activeTab === 'fonts'
                ? 'hidden'
                : 'space-y-2.5 overflow-y-auto narrow-scrollbar md:pr-2 sm:pb-4 flex-1 min-w-0 min-h-0'
            }
          >
            {activeTab === 'identity' && (
              <div className="space-y-3">
                <InputField
                  label={t('common.name')}
                  id="themeName"
                  errors={
                    nameError
                      ? { themeName: { type: 'required', message: nameError } }
                      : undefined
                  }
                  inputProps={{
                    value: name,
                    onChange: (e) => {
                      set('name', e.target.value);
                      setNameError(null);
                    },
                  }}
                  placeholder="Eurovision 2026"
                />

                {!!user && (
                  <div className="flex flex-col gap-1">
                    <CustomSelect
                      options={themeGroupOptions}
                      value={themeGroupId}
                      onChange={(value) => set('groupId', value)}
                      label={t('widgets.themes.groups.groupLabel')}
                      id="theme-group-select"
                      withIndicator={false}
                      selectClassName="!shadow-none"
                      labelClassName="!text-base mb-1"
                    />
                  </div>
                )}

                <TextareaField
                  id="themeDesc"
                  label={t('common.description')}
                  placeholder={t('common.optionalDescription')}
                  textareaProps={{
                    value: description,
                    onChange: (e) => set('description', e.target.value),
                  }}
                />

                <Checkbox
                  id="isPublic"
                  label={t('widgets.themes.makeThemePublic')}
                  labelClassName="w-full !px-0 !pt-1 !items-start"
                  checked={isPublic}
                  onChange={(e) => set('isPublic', e.target.checked)}
                />
              </div>
            )}
            {activeTab === 'look' && (
              <div className="space-y-4">
                <div className="flex gap-3 items-end flex-wrap">
                  <CustomSelect
                    options={ALL_THEME_OPTIONS}
                    groups={[
                      { label: 'ESC', options: THEME_OPTIONS },
                      { label: 'JESC', options: JESC_THEME_OPTIONS },
                      { label: 'ESC Asia', options: ASIA_THEME_OPTIONS },
                    ]}
                    value={baseThemeYear}
                    labelClassName="!text-base !font-medium mb-1"
                    onChange={(year) => edit((d) => changeBase(d, year))}
                    id="baseTheme-select-box"
                    label={t('widgets.themes.baseTheme')}
                    className="sm:w-[130px] w-[110px]"
                  />
                </div>

                <div>
                  <h4 className="text-sm font-medium text-white mb-2">
                    {t('widgets.themes.interfaceColor')}
                  </h4>
                  <InterfaceColorSliders
                    hsva={hsva}
                    onChange={handleInterfaceColorChange}
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1">
                    <h4 className="text-sm font-medium text-white">
                      {t('widgets.themes.backgroundImage')}
                    </h4>
                    {!!uploadedFile && (
                      <Button
                        variant="secondary"
                        className="w-fit pointer-events-auto text-sm !py-1.5 !px-4"
                        Icon={<UndoIcon className="w-4 h-4" />}
                        onClick={() => {
                          setMedia('image', {});
                        }}
                      ></Button>
                    )}
                  </div>
                  <div className="space-y-3">
                    <div
                      onDragEnter={handleDragIn}
                      onDragLeave={handleDragOut}
                      onDragOver={handleDrag}
                      onDrop={handleDrop}
                      className={`flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-[10px] p-3 cursor-pointer transition-colors ${
                        isDragOver
                          ? 'border-white bg-primary-700/50'
                          : 'border-white/40'
                      }`}
                    >
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png, image/jpeg, image/webp"
                        onChange={(e) =>
                          handleFileChange(e.target.files?.[0] ?? null)
                        }
                        className="hidden"
                      />
                      <UploadIcon className="w-8 h-8 text-white pointer-events-none" />
                      <p className="text-white text-xs pointer-events-none">
                        {t('common.dragAndDropOrClickToUpload')}
                      </p>
                      <Button
                        variant="tertiary"
                        className="w-fit pointer-events-auto text-sm !py-1.5"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        {t('common.browse')}
                      </Button>
                    </div>

                    <Input
                      type="text"
                      value={uploadedFile ? '' : backgroundImageUrl}
                      onChange={(e) => {
                        setMedia('image', { url: e.target.value });
                      }}
                      placeholder={t('common.pasteImageUrl')}
                      disabled={!!uploadedFile}
                    />
                    <PortraitBackgroundField
                      url={backgroundPortraitUrl}
                      file={portraitFile}
                      previewSrc={portraitPreviewSrc}
                      mainSrc={displayBg || null}
                      onPickFile={(file) => void handlePickPortrait(file)}
                      onUrlChange={handlePortraitUrlChange}
                      onRemove={handleRemovePortrait}
                    />
                  </div>
                </div>

                <BackgroundVideoField
                  url={backgroundVideoUrl}
                  file={videoFile}
                  linkFailed={videoLinkFailed}
                  uploadPercent={videoUploadPercent}
                  onPickFile={handlePickVideo}
                  onUrlChange={handleVideoUrlChange}
                  onRemove={handleRemoveVideo}
                />
              </div>
            )}
            {activeTab === 'visuals' && (
              <div className="space-y-3">
                <Checkbox
                  id="uppercase-entry-name"
                  label={t('widgets.themes.visualDetails.uppercaseEntryName')}
                  labelClassName="w-full !px-0 !pt-1 !items-start"
                  checked={uppercaseEntryName}
                  onChange={(e) =>
                    setOption('uppercaseEntryName', e.target.checked)
                  }
                />
                <Checkbox
                  id="jury-active-points-underline"
                  label={t(
                    'widgets.themes.visualDetails.juryActivePointsUnderline',
                  )}
                  labelClassName="w-full !px-0 !pt-1 !items-start"
                  checked={juryActivePointsUnderline}
                  onChange={(e) =>
                    setOption('juryActivePointsUnderline', e.target.checked)
                  }
                />
                <Checkbox
                  id="jury-points-panel-rounded"
                  label={t(
                    'widgets.themes.visualDetails.juryPointsPanelRounded',
                  )}
                  labelClassName="w-full !px-0 !pt-1 !items-start"
                  checked={isJuryPointsPanelRounded}
                  onChange={(e) =>
                    setOption('isJuryPointsPanelRounded', e.target.checked)
                  }
                />
                <Checkbox
                  id="use-points-count-up-animation"
                  label={t(
                    'widgets.themes.visualDetails.usePointsCountUpAnimation',
                  )}
                  labelClassName="w-full !px-0 !pt-1 !items-start"
                  checked={usePointsCountUpAnimation}
                  onChange={(e) =>
                    setOption('usePointsCountUpAnimation', e.target.checked)
                  }
                />
                <Checkbox
                  id="rounded-country-container"
                  label={t(
                    'widgets.themes.visualDetails.roundedCountryContainer',
                  )}
                  labelClassName="w-full !px-0 !pt-1 !items-start"
                  checked={roundedCountryContainer}
                  onChange={(e) =>
                    setOption('roundedCountryContainer', e.target.checked)
                  }
                />

                <div className="grid xs:grid-cols-2 grid-cols-1 items-center xs:gap-3 gap-2">
                  <CustomSelect
                    options={[
                      {
                        label: t(
                          'widgets.themes.visualDetails.boardAnimations.flip',
                        ),
                        value: 'flip',
                      },
                      {
                        label: t(
                          'widgets.themes.visualDetails.boardAnimations.teleport',
                        ),
                        value: 'teleport',
                      },
                    ]}
                    value={boardAnimationMode}
                    labelClassName="!text-base !font-medium mb-1"
                    onChange={(value) =>
                      setOption(
                        'boardAnimationMode',
                        value as BoardAnimationMode,
                      )
                    }
                    id="board-animation-mode-select"
                    label={t('widgets.themes.visualDetails.boardAnimation')}
                    withIndicator={false}
                  />
                  <CustomSelect
                    options={DOUZE_POINTS_ANIMATION_MODES.map((mode) => ({
                      label: t(
                        `widgets.themes.visualDetails.douzePointsAnimations.${mode}`,
                      ),
                      value: mode,
                    }))}
                    value={douzePointsAnimationMode}
                    labelClassName="!text-base !font-medium mb-1"
                    onChange={(value) =>
                      setOption(
                        'douzePointsAnimationMode',
                        value as DouzePointsAnimationMode,
                      )
                    }
                    id="douze-points-animation-mode-select"
                    label={t(
                      'widgets.themes.visualDetails.douzePointsAnimation',
                    )}
                    withIndicator={false}
                  />
                  <CustomSelect
                    options={[
                      {
                        label: t(
                          'widgets.themes.visualDetails.pointsContainerShapes.curvedEdge',
                        ),
                        value: 'triangle',
                      },
                      {
                        label: t(
                          'widgets.themes.visualDetails.pointsContainerShapes.square',
                        ),
                        value: 'square',
                      },
                      {
                        label: t(
                          'widgets.themes.visualDetails.pointsContainerShapes.transparent',
                        ),
                        value: 'transparent',
                      },
                    ]}
                    value={pointsContainerShape}
                    labelClassName="!text-base !font-medium mb-1"
                    onChange={(value) =>
                      setOption(
                        'pointsContainerShape',
                        value as 'triangle' | 'square' | 'transparent',
                      )
                    }
                    id="points-container-shape-select"
                    label={t(
                      'widgets.themes.visualDetails.pointsContainerShapes.title',
                    )}
                    withIndicator={false}
                  />
                  <CustomSelect
                    options={[
                      {
                        label: t(
                          'widgets.themes.visualDetails.flagShapes.largeRectangle',
                        ),
                        value: 'big-rectangle',
                      },
                      {
                        label: t(
                          'widgets.themes.visualDetails.flagShapes.smallRectangle',
                        ),
                        value: 'small-rectangle',
                      },
                      {
                        label: t(
                          'widgets.themes.visualDetails.flagShapes.square',
                        ),
                        value: 'square',
                      },
                      {
                        label: t(
                          'widgets.themes.visualDetails.flagShapes.circle',
                        ),
                        value: 'round',
                      },
                      {
                        label: t(
                          'widgets.themes.visualDetails.flagShapes.circleWithBorder',
                        ),
                        value: 'round-border',
                      },
                      {
                        label: t(
                          'widgets.themes.visualDetails.flagShapes.none',
                        ),
                        value: 'none',
                      },
                    ]}
                    value={flagShape}
                    labelClassName="!text-base !font-medium mb-1"
                    onChange={(value) =>
                      setOption('flagShape', value as FlagShape)
                    }
                    id="flag-shape-select"
                    label={t('widgets.themes.visualDetails.flagShapes.title')}
                    withIndicator={false}
                  />
                  {/* Over the flag needs a flag and square rows. */}
                  {canShowLastPointsOverFlag(
                    flagShape,
                    roundedCountryContainer,
                  ) && (
                    <CustomSelect
                      options={LAST_POINTS_POSITIONS.map((position) => ({
                        label: t(
                          `widgets.themes.visualDetails.lastPointsPositions.${position}`,
                        ),
                        value: position,
                      }))}
                      value={lastPointsPosition}
                      labelClassName="!text-base !font-medium mb-1"
                      onChange={(value) =>
                        setOption(
                          'lastPointsPosition',
                          value as LastPointsPosition,
                        )
                      }
                      id="last-points-position-select"
                      label={t(
                        'widgets.themes.visualDetails.lastPointsPositions.title',
                      )}
                      withIndicator={false}
                    />
                  )}
                </div>

                <div className="flex items-end gap-3">
                  <CustomSelect
                    options={VOTE_INTRO_LOOKS.map((look) => ({
                      label: t(`simulation.voteIntro.looks.${look}`),
                      value: look,
                    }))}
                    value={voteIntroLook}
                    labelClassName="!text-base !font-medium mb-1"
                    onChange={(value) =>
                      setOption('voteIntroLook', value as VoteIntroLook)
                    }
                    id="vote-intro-look-select"
                    label={t('simulation.voteIntro.title')}
                    className="min-w-0 flex-1"
                    withIndicator={false}
                  />
                  <PreviewButton
                    look={voteIntroLook}
                    uppercase={uppercaseEntryName}
                    background={{
                      color: defaultColors.appBgColor,
                      image:
                        displayBg ||
                        getThemeForYear(baseThemeYear).backgroundImage,
                    }}
                    dataTheme="custom-preview"
                  />
                </div>

                <DouzeOptionsSection
                  key={douzePointsAnimationMode}
                  mode={douzePointsAnimationMode}
                  options={douzeOptions}
                  onChange={(next) => {
                    set('douzeOptions', next);
                    setDouzeReplay((n) => n + 1);
                  }}
                  overrides={overrides}
                  defaultColors={defaultColors}
                  onOverridesChange={(next) => {
                    set('overrides', next);
                    setDouzeReplay((n) => n + 1);
                  }}
                />
              </div>
            )}
            {activeTab === 'colors' && (
              <ColorOverridesSection
                defaultColors={defaultColors}
                overrides={overrides}
                onChange={(next) => set('overrides', next)}
                initialCategory={colorCategory}
                onCategoryChange={setColorCategory}
              />
            )}
            {activeTab === 'sound' && (
              <SoundTab
                slots={soundSlots}
                onChange={(next) =>
                  edit((d) => ({
                    ...d,
                    sounds: typeof next === 'function' ? next(d.sounds) : next,
                  }))
                }
                baseThemeYear={baseThemeYear}
                removedUrls={removedSoundUrls}
              />
            )}
          </div>

          {isWide && (
            <div className="narrow-scrollbar min-h-0 min-w-0 flex-none basis-[46%] overflow-y-auto pb-4 md:basis-[42%] lg:basis-[38%]">
              {preview}
            </div>
          )}
        </div>
      </div>
    </FramedModal>
  );
};

/** Mounted while it's open: one draft per visit. */
const CustomizeThemeModal: React.FC<CustomizeThemeModalProps> = (props) => {
  const { initialTheme, isEditMode } = props;
  const themeYear = useGeneralStore((state) => state.themeYear);
  const [store] = useState(() =>
    createThemeDraftStore(
      draftFromTheme(
        initialTheme,
        isEditMode ? 'edit' : initialTheme ? 'remix' : 'new',
        themeYear,
      ),
    ),
  );

  useEffect(() => () => store.fileUrls.revokeAll(), [store]);

  return (
    <ThemeDraftProvider store={store}>
      <ThemeEditor {...props} />
    </ThemeDraftProvider>
  );
};

export default CustomizeThemeModal;
