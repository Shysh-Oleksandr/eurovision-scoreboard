import { useTranslations } from 'next-intl';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import BackgroundVideoField, {
  BACKGROUND_VIDEO_LINK_PROBLEM_KEYS,
} from './BackgroundVideoField';
import ColorOverridesSection from './ColorOverridesSection';
import DouzeOptionsSection from './DouzeOptionsSection';
import FontPickerField from './fonts/FontPickerField';
import {
  builtinSelection,
  customSelection,
  FontSelection,
} from './fonts/fontPickerTypes';
import InterfaceColorSliders, { type HsvaValue } from './InterfaceColorSliders';
import PortraitBackgroundField, {
  PORTRAIT_BG_LINK_PROBLEM_KEYS,
} from './PortraitBackgroundField';
import {
  emptySoundDelaySecTextState,
  emptySoundFileState,
  emptySoundUrlState,
  isValidHttpsSoundUrl,
  SOUND_ACCEPT_MIMES,
  SOUND_MAX_BYTES,
  soundDelayMsToSecondsInputValue,
  soundDelaySecondsInputToMs,
} from './sounds/customizeThemeSoundConstants';
import CustomizeThemeSoundEffectsSection from './sounds/CustomizeThemeSoundEffectsSection';
import ThemePreviewCountryItem from './ThemePreviewCountryItem';

import {
  useCreateThemeMutation,
  useReportThemeDuplicateMutation,
  useThemeGroupsQuery,
  useUpdateThemeMutation,
  useUploadThemeBackgroundMutation,
  useUploadThemeBackgroundVideoMutation,
  useUploadThemeSoundMutation,
} from '@/api/themes';
import { ArrowIcon } from '@/assets/icons/ArrowIcon';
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
import { Tooltip } from '@/components/common/Tooltip';
import { Input } from '@/components/Input';
import {
  ASIA_THEME_OPTIONS,
  JESC_THEME_OPTIONS,
  THEME_OPTIONS,
} from '@/data/data';
import { type DouzeOptions, restrictDouzeOptions } from '@/douze/options';
import { getDouzeOptionsSupport } from '@/douze/registry';
import { toastAxiosError } from '@/helpers/parseAxiosError';
import { toast } from '@/helpers/toast';
import { toFixedIfDecimalFloat } from '@/helpers/toFixedIfDecimal';
import { useConfirmModalClose } from '@/hooks/useConfirmModalClose';
import { useDebounce } from '@/hooks/useDebounce';
import { useImageUpload } from '@/hooks/useImageUpload';
import { useThrottledValue } from '@/hooks/useThrottledValue';
import { useIsOffline } from '@/state/connectivityStore';
import { useGeneralStore } from '@/state/generalStore';
import { useAuthStore } from '@/state/useAuthStore';
import { checkBackgroundVideoLink } from '@/theme/backgroundVideo/backgroundVideoRules';
import { normalizeFontAlias } from '@/theme/fontAliases';
import { checkPortraitBgLink } from '@/theme/portraitBackground';
import { themeContentFingerprint } from '@/theme/themeFingerprint';
import { getThemeForYear } from '@/theme/themes';
import {
  THEME_SOUND_EVENTS,
  type ThemeSoundEventId,
} from '@/theme/themeSoundEvents';
import {
  canShowLastPointsOverFlag,
  DOUZE_POINTS_ANIMATION_MODES,
  LAST_POINTS_POSITIONS,
  resolveThemeSpecificsForBaseThemeYear,
  resolveThemeSpecificsForCustomTheme,
} from '@/theme/themeSpecifics';
import { applyCustomTheme, getDefaultThemeColors } from '@/theme/themeUtils';
import {
  FlagShape,
  LastPointsPosition,
  PointsContainerShape,
  ThemeSpecifics,
} from '@/theme/types';
import { useThemeColor } from '@/theme/useThemeColor';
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

// The live-preview theme's timestamps are never rendered — only the visual
// content is applied. Use a fixed value so rebuilding the preview object on
// every tweak doesn't allocate a fresh Date each time.
const PREVIEW_TIMESTAMP = '1970-01-01T00:00:00.000Z';

const TAB_ORDER = ['identity', 'look', 'visuals', 'colors', 'sound'] as const;

type ThemeTab = (typeof TAB_ORDER)[number];

interface CustomizeThemeModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTheme?: CustomTheme;
  isEditMode?: boolean;
}

const CustomizeThemeModal: React.FC<CustomizeThemeModalProps> = ({
  isOpen,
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
  });

  const themeYear = useGeneralStore((state) => state.themeYear);
  const applyCustomThemeToStore = useGeneralStore((s) => s.applyCustomTheme);
  const currentCustomTheme = useGeneralStore((s) => s.customTheme);
  const primaryColor = useThemeColor('primary.800' as any);
  const hueRegex = /^hsl\(\s*([\d.]+)\s*,/i;
  const match = primaryColor.match(hueRegex);
  const themeHue = match ? parseFloat(match[1]) : 270;

  // Form state
  const [name, setName] = useState('');
  // Shown under the Name field (Identity tab) after a save without one.
  const [nameError, setNameError] = useState<string | null>(null);
  const [description, setDescription] = useState('');
  const [baseThemeYear, setBaseThemeYear] = useState(themeYear);
  const [hue, setHue] = useState(themeHue);
  const [hsva, setHsva] = useState({ h: themeHue, s: 80, v: 60, a: 1 });

  const [isPublic, setIsPublic] = useState(true);
  const [backgroundImageUrl, setBackgroundImageUrl] = useState('');
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  // Optional image for portrait screens: a picked file (uploaded on save) or
  // an https link.
  const [backgroundPortraitUrl, setBackgroundPortraitUrl] = useState('');
  const [portraitFile, setPortraitFile] = useState<File | null>(null);
  // Background video: a picked file (uploaded on save) or an https link.
  const [backgroundVideoUrl, setBackgroundVideoUrl] = useState('');
  const [videoFile, setVideoFile] = useState<File | null>(null);
  const [videoUploadPercent, setVideoUploadPercent] = useState<number | null>(
    null,
  );
  const [videoLinkFailed, setVideoLinkFailed] = useState(false);
  const [videoObjectUrl, setVideoObjectUrl] = useState<string | null>(null);
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  // Fonts: the UI slot always carries a built-in alias as the fallback stack
  // (also the value saved as `fontAlias` when a custom font is chosen).
  const [uiFont, setUiFont] = useState<FontSelection>(builtinSelection());
  const [uiFallbackAlias, setUiFallbackAlias] = useState('montserrat');
  const [scoreboardMode, setScoreboardMode] = useState<'same' | 'custom'>(
    'same',
  );
  const [scoreboardFont, setScoreboardFont] = useState<FontSelection>(
    builtinSelection(),
  );

  const handleUiFontChange = useCallback((selection: FontSelection) => {
    setUiFont(selection);
    if (selection.kind === 'builtin') setUiFallbackAlias(selection.alias);
  }, []);

  const handleScoreboardModeChange = useCallback(
    (same: boolean) => {
      setScoreboardMode(same ? 'same' : 'custom');
      // Start the scoreboard slot from the UI font so unchecking is a no-op visually.
      if (!same) setScoreboardFont(uiFont);
    },
    [uiFont],
  );

  // Theme-specific UI options
  const [uppercaseEntryName, setUppercaseEntryName] = useState(true);
  const [pointsContainerShape, setPointsContainerShape] =
    useState<PointsContainerShape>('triangle');
  const [lastPointsPosition, setLastPointsPosition] =
    useState<LastPointsPosition>('total');
  const [flagShape, setFlagShape] = useState<FlagShape>('big-rectangle');
  const [juryActivePointsUnderline, setJuryActivePointsUnderline] =
    useState(true);
  const [isJuryPointsPanelRounded, setIsJuryPointsPanelRounded] =
    useState(false);
  const [usePointsCountUpAnimation, setUsePointsCountUpAnimation] =
    useState(true);
  const [boardAnimationMode, setBoardAnimationMode] =
    useState<BoardAnimationMode>('flip');
  const [douzePointsAnimationMode, setDouzePointsAnimationMode] =
    useState<DouzePointsAnimationMode>('heartsGrid');
  const [douzeOptions, setDouzeOptions] = useState<DouzeOptions | null>(null);
  const [voteIntroLook, setVoteIntroLook] = useState<VoteIntroLook>('bands');
  /** Bumped by every change to the options: the preview plays the 12 again. */
  const [douzeReplay, setDouzeReplay] = useState(0);
  // What is saved and played: only what the chosen animation offers (the
  // state keeps the rest, so switching back restores it).
  const activeDouzeOptions = useMemo(
    () =>
      restrictDouzeOptions(
        douzeOptions,
        getDouzeOptionsSupport(douzePointsAnimationMode),
      ),
    [douzeOptions, douzePointsAnimationMode],
  );
  const [roundedCountryContainer, setRoundedCountryContainer] = useState(false);
  const [soundUrls, setSoundUrls] =
    useState<Record<ThemeSoundEventId, string>>(emptySoundUrlState);
  const [soundFiles, setSoundFiles] =
    useState<Record<ThemeSoundEventId, File | null>>(emptySoundFileState);
  const [soundDelaySecText, setSoundDelaySecText] = useState<
    Record<ThemeSoundEventId, string>
  >(emptySoundDelaySecTextState);
  const [soundDragOver, setSoundDragOver] = useState<ThemeSoundEventId | null>(
    null,
  );
  const [soundPreviewState, setSoundPreviewState] = useState<{
    event: ThemeSoundEventId;
    paused: boolean;
  } | null>(null);
  const [themeGroupId, setThemeGroupId] = useState('');
  const soundPreviewAudioRef = useRef<HTMLAudioElement | null>(null);
  const soundPreviewObjectUrlRef = useRef<string | null>(null);
  const stopSoundPreview = useCallback(() => {
    const a = soundPreviewAudioRef.current;

    if (a) {
      a.pause();
      a.src = '';
    }
    if (soundPreviewObjectUrlRef.current) {
      URL.revokeObjectURL(soundPreviewObjectUrlRef.current);
      soundPreviewObjectUrlRef.current = null;
    }
    soundPreviewAudioRef.current = null;
    setSoundPreviewState(null);
  }, []);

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

  // The preview plays a picked file from an object URL, and a link once
  // typing pauses (not one request per keystroke).
  useEffect(() => {
    if (!videoFile) {
      setVideoObjectUrl(null);

      return undefined;
    }
    const objectUrl = URL.createObjectURL(videoFile);

    setVideoObjectUrl(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [videoFile]);
  const debouncedVideoUrl = useDebounce(backgroundVideoUrl.trim(), 500);
  const videoPreviewSrc = videoFile
    ? videoObjectUrl
    : debouncedVideoUrl && !checkBackgroundVideoLink(debouncedVideoUrl)
    ? debouncedVideoUrl
    : null;
  const { mutateAsync: reportDuplicate } = useReportThemeDuplicateMutation();
  const user = useAuthStore((s) => s.user);

  const { data: themeGroups = [] } = useThemeGroupsQuery(!!user && isOpen);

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
  const debouncedShade = useThrottledValue(hsva.v, 100);
  const debouncedOverrides = useThrottledValue(overrides, 100);
  const debouncedHsva = useMemo(
    () => ({ ...hsva, h: debouncedHue, v: debouncedShade }),
    [hsva, debouncedHue, debouncedShade],
  );

  // Get default colors for the current base theme and selected HSVA (shade-aware)
  const defaultColors = useMemo(
    () => getDefaultThemeColors(baseThemeYear, debouncedHsva),
    [baseThemeYear, debouncedHsva],
  );

  const applyThemeSpecificsFormState = useCallback(
    (specifics: ThemeSpecifics) => {
      setPointsContainerShape(specifics.pointsContainerShape);
      setLastPointsPosition(specifics.lastPointsPosition);
      setUppercaseEntryName(specifics.uppercaseEntryName);
      setJuryActivePointsUnderline(specifics.juryActivePointsUnderline);
      setIsJuryPointsPanelRounded(specifics.isJuryPointsPanelRounded);
      setFlagShape(specifics.flagShape);
      setUsePointsCountUpAnimation(specifics.usePointsCountUpAnimation);
      setRoundedCountryContainer(specifics.roundedCountryContainer);
      setBoardAnimationMode(specifics.boardAnimationMode);
      setDouzePointsAnimationMode(specifics.douzePointsAnimationMode);
      setDouzeOptions(specifics.douzeOptions ?? null);
      setVoteIntroLook(specifics.voteIntroLook);
      // Base-theme defaults reset both font slots (custom picks are re-applied
      // by the init effect when editing an existing theme).
      const alias = normalizeFontAlias(specifics.fontAlias);

      setUiFont(builtinSelection(alias));
      setUiFallbackAlias(alias);
      if (specifics.scoreboardFontAlias) {
        setScoreboardMode('custom');
        setScoreboardFont(builtinSelection(specifics.scoreboardFontAlias));
      } else {
        setScoreboardMode('same');
        setScoreboardFont(builtinSelection(alias));
      }
    },
    [],
  );

  const handleInterfaceColorChange = useCallback((next: HsvaValue) => {
    setHue(toFixedIfDecimalFloat(next.h));
    setHsva(next);
  }, []);

  const handleBaseThemeYearChange = useCallback(
    (year: string) => {
      setBaseThemeYear(year);
      applyThemeSpecificsFormState(resolveThemeSpecificsForBaseThemeYear(year));
    },
    [applyThemeSpecificsFormState],
  );

  // Initialize form with theme to edit
  useEffect(() => {
    setNameError(null);

    if (initialTheme) {
      const resolvedInitialThemeSpecifics =
        resolveThemeSpecificsForCustomTheme(initialTheme);

      setName(initialTheme.name);
      setDescription(initialTheme.description || '');
      setBaseThemeYear(initialTheme.baseThemeYear);
      setHue(initialTheme.hue);
      setHsva({
        h: initialTheme.hue,
        s: 80,
        v: initialTheme.shadeValue ?? 60,
        a: 1,
      });
      // Remixing someone's theme starts as a private draft — discourages using
      // "Remix" as a public re-save. Editing keeps the theme's own visibility.
      setIsPublic(isEditMode ? initialTheme.isPublic : false);
      setThemeGroupId(initialTheme.groupId || '');
      setBackgroundImageUrl(initialTheme.backgroundImageUrl || '');
      setBackgroundPortraitUrl(initialTheme.backgroundImagePortraitUrl || '');
      setPortraitFile(null);
      setBackgroundVideoUrl(initialTheme.backgroundVideoUrl || '');
      setVideoFile(null);
      setVideoUploadPercent(null);
      setVideoLinkFailed(false);
      setOverrides(initialTheme.overrides || {});
      setUploadedFile(null);
      applyThemeSpecificsFormState(resolvedInitialThemeSpecifics);
      // Custom fonts ride on the theme as snapshots; only trust one that
      // matches the id the theme references (a deleted font degrades to the alias).
      const uiSnapshot =
        initialTheme.fontId &&
        initialTheme.customFonts?.ui?._id === initialTheme.fontId
          ? initialTheme.customFonts.ui
          : undefined;

      if (uiSnapshot) setUiFont(customSelection(uiSnapshot));
      const scoreboardSnapshot =
        initialTheme.scoreboardFontId &&
        initialTheme.customFonts?.scoreboard?._id ===
          initialTheme.scoreboardFontId
          ? initialTheme.customFonts.scoreboard
          : undefined;

      if (scoreboardSnapshot) {
        setScoreboardMode('custom');
        setScoreboardFont(customSelection(scoreboardSnapshot));
      }
      setSoundUrls(() => {
        const next = emptySoundUrlState();

        if (initialTheme.themeSounds) {
          for (const e of THEME_SOUND_EVENTS) {
            const u = initialTheme.themeSounds?.[e]?.url;

            if (u) next[e] = u;
          }
        }

        return next;
      });
      setSoundFiles(emptySoundFileState());
      setSoundDelaySecText(() => {
        const next = emptySoundDelaySecTextState();

        if (initialTheme.themeSounds) {
          for (const e of THEME_SOUND_EVENTS) {
            const d = initialTheme.themeSounds?.[e]?.delayMs;

            if (typeof d === 'number' && Number.isFinite(d) && d > 0) {
              next[e] = soundDelayMsToSecondsInputValue(d);
            }
          }
        }

        return next;
      });
    } else {
      setName('');
      setDescription('');
      setBaseThemeYear(themeYear);
      setHue(themeHue);
      setHsva({ h: themeHue, s: 80, v: 60, a: 1 });
      setIsPublic(true);
      setBackgroundImageUrl('');
      setBackgroundPortraitUrl('');
      setPortraitFile(null);
      setBackgroundVideoUrl('');
      setVideoFile(null);
      setVideoUploadPercent(null);
      setVideoLinkFailed(false);
      setOverrides({});
      setUploadedFile(null);
      applyThemeSpecificsFormState(
        resolveThemeSpecificsForBaseThemeYear(themeYear),
      );
      setSoundUrls(emptySoundUrlState());
      setSoundFiles(emptySoundFileState());
      setSoundDelaySecText(emptySoundDelaySecTextState());
      setThemeGroupId('');
    }
  }, [
    initialTheme,
    isEditMode,
    isOpen,
    themeYear,
    themeHue,
    applyThemeSpecificsFormState,
  ]);

  // Live preview effect
  useEffect(() => {
    if (!isOpen) return;

    const previewThemeSounds: Partial<
      Record<ThemeSoundEventId, { url: string; delayMs?: number }>
    > = {};

    for (const e of THEME_SOUND_EVENTS) {
      const u = soundUrls[e].trim();

      if (u) {
        const d = soundDelaySecondsInputToMs(soundDelaySecText[e]);

        previewThemeSounds[e] = d > 0 ? { url: u, delayMs: d } : { url: u };
      }
    }

    const previewTheme: CustomTheme = {
      _id: 'preview',
      name: 'Preview',
      userId: 'preview',
      isPublic: false,
      likes: 0,
      saves: 0,
      baseThemeYear,
      hue: debouncedHue,
      shadeValue: debouncedShade,
      overrides: debouncedOverrides,
      backgroundImageUrl,
      createdAt: PREVIEW_TIMESTAMP,
      updatedAt: PREVIEW_TIMESTAMP,
      pointsContainerShape,
      lastPointsPosition,
      uppercaseEntryName,
      juryActivePointsUnderline,
      isJuryPointsPanelRounded,
      flagShape,
      usePointsCountUpAnimation,
      roundedCountryContainer,
      boardAnimationMode,
      douzePointsAnimationMode,
      themeSounds:
        Object.keys(previewThemeSounds).length > 0
          ? previewThemeSounds
          : undefined,
      fontAlias: uiFont.kind === 'builtin' ? uiFont.alias : uiFallbackAlias,
      fontId: uiFont.kind === 'custom' ? uiFont.font._id : undefined,
      scoreboardFontAlias:
        scoreboardMode === 'custom' && scoreboardFont.kind === 'builtin'
          ? scoreboardFont.alias
          : undefined,
      scoreboardFontId:
        scoreboardMode === 'custom' && scoreboardFont.kind === 'custom'
          ? scoreboardFont.font._id
          : undefined,
      customFonts: {
        ui: uiFont.kind === 'custom' ? uiFont.font : undefined,
        scoreboard:
          scoreboardMode === 'custom' && scoreboardFont.kind === 'custom'
            ? scoreboardFont.font
            : undefined,
      },
    };

    applyCustomTheme(previewTheme, true);
  }, [
    debouncedHue,
    debouncedShade,
    baseThemeYear,
    backgroundImageUrl,
    debouncedOverrides,
    pointsContainerShape,
    lastPointsPosition,
    uppercaseEntryName,
    juryActivePointsUnderline,
    isJuryPointsPanelRounded,
    flagShape,
    usePointsCountUpAnimation,
    roundedCountryContainer,
    boardAnimationMode,
    douzePointsAnimationMode,
    soundUrls,
    soundDelaySecText,
    isOpen,
    uiFont,
    uiFallbackAlias,
    scoreboardMode,
    scoreboardFont,
  ]);

  // Stop preview when closing. Parent often unmounts us via `{open && <Modal />}` so `isOpen`
  // may never transition to false in a render — rely on cleanup on unmount as well.
  useEffect(() => {
    if (!isOpen) {
      stopSoundPreview();
    }

    return () => {
      stopSoundPreview();
    };
  }, [isOpen, stopSoundPreview]);

  const handleSoundDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleSoundRowDragEnter =
    (event: ThemeSoundEventId) => (e: React.DragEvent) => {
      handleSoundDrag(e);
      if (e.dataTransfer?.types?.includes('Files')) {
        setSoundDragOver(event);
      }
    };

  const handleSoundRowDragLeave =
    (event: ThemeSoundEventId) => (e: React.DragEvent) => {
      handleSoundDrag(e);
      const related = e.relatedTarget as Node | null;

      if (!related || !e.currentTarget.contains(related)) {
        setSoundDragOver((cur) => (cur === event ? null : cur));
      }
    };

  const handleSoundRowDrop =
    (event: ThemeSoundEventId) => (e: React.DragEvent) => {
      handleSoundDrag(e);
      setSoundDragOver(null);
      const f = e.dataTransfer.files?.[0];

      if (f) handleSoundFilePick(event, f);
      e.dataTransfer.clearData();
    };

  const handleSoundFilePick = (event: ThemeSoundEventId, file: File | null) => {
    if (!file) return;
    if (file.size > SOUND_MAX_BYTES) {
      toast.error(t('widgets.themes.soundFileTooLarge'));

      return;
    }
    if (!SOUND_ACCEPT_MIMES.has(file.type)) {
      toast.error(t('widgets.themes.invalidSoundFile'));

      return;
    }
    if (soundPreviewState?.event === event) stopSoundPreview();
    setSoundFiles((p) => ({ ...p, [event]: file }));
    setSoundUrls((p) => ({ ...p, [event]: '' }));
  };

  const toggleSoundPreview = (event: ThemeSoundEventId) => {
    const file = soundFiles[event];
    const url = soundUrls[event].trim();

    if (!file && !isValidHttpsSoundUrl(url)) return;

    if (soundPreviewState?.event === event) {
      if (soundPreviewAudioRef.current) {
        const a = soundPreviewAudioRef.current;

        if (!soundPreviewState.paused) {
          a.pause();
          setSoundPreviewState({ event, paused: true });

          return;
        }
        void a
          .play()
          .then(() => setSoundPreviewState({ event, paused: false }))
          .catch(() => {
            toast.error(t('widgets.themes.previewSoundFailed'));
            stopSoundPreview();
          });

        return;
      }
    }

    stopSoundPreview();

    let src: string;

    if (file) {
      const ou = URL.createObjectURL(file);

      soundPreviewObjectUrlRef.current = ou;
      src = ou;
    } else {
      src = url;
    }

    const audio = new Audio(src);

    soundPreviewAudioRef.current = audio;
    audio.addEventListener('ended', () => {
      stopSoundPreview();
    });
    setSoundPreviewState({ event, paused: false });
    void audio
      .play()
      .then(() => setSoundPreviewState({ event, paused: false }))
      .catch(() => {
        toast.error(t('widgets.themes.previewSoundFailed'));
        stopSoundPreview();
      });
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

    for (const event of THEME_SOUND_EVENTS) {
      const u = soundUrls[event].trim();

      if (!soundFiles[event] && u && !u.startsWith('https://')) {
        toast.error(t('widgets.themes.soundUrlHttpsOnly'));

        return;
      }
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

    // Font fields as they will be saved (shared by the fingerprint and payload).
    const payloadFontAlias =
      uiFont.kind === 'builtin' ? uiFont.alias : uiFallbackAlias;
    const payloadFontId =
      uiFont.kind === 'custom' ? uiFont.font._id : undefined;
    const payloadScoreboardFontAlias =
      scoreboardMode === 'custom' && scoreboardFont.kind === 'builtin'
        ? scoreboardFont.alias
        : undefined;
    const payloadScoreboardFontId =
      scoreboardMode === 'custom' && scoreboardFont.kind === 'custom'
        ? scoreboardFont.font._id
        : undefined;

    // A "remix" is a brand-new theme created from someone else's theme.
    const isRemix =
      !!initialTheme &&
      !isEditMode &&
      !!user &&
      initialTheme.userId !== user._id;

    // Block publishing a remix that wasn't actually changed — it just clutters
    // the public gallery with duplicates. Saving privately is still allowed.
    if (isRemix && isPublic) {
      const formSounds: Record<string, { url: string; delayMs?: number }> = {};

      for (const event of THEME_SOUND_EVENTS) {
        if (soundFiles[event]) {
          // A freshly picked file is always a change.
          formSounds[event] = { url: '__file__' };
          continue;
        }
        const u = soundUrls[event].trim();

        if (u) {
          const d = soundDelaySecondsInputToMs(soundDelaySecText[event]);

          formSounds[event] = d > 0 ? { url: u, delayMs: d } : { url: u };
        }
      }

      const srcSpecifics = resolveThemeSpecificsForCustomTheme(initialTheme);
      const formFingerprint = themeContentFingerprint({
        baseThemeYear,
        hue,
        shadeValue: hsva.v,
        overrides,
        background: uploadedFile ? '__file__' : backgroundImageUrl,
        backgroundPortrait: portraitFile
          ? '__file__'
          : backgroundPortraitUrl.trim(),
        backgroundVideo: videoFile ? '__file__' : backgroundVideoUrl.trim(),
        pointsContainerShape,
        lastPointsPosition,
        uppercaseEntryName,
        juryActivePointsUnderline,
        isJuryPointsPanelRounded,
        flagShape,
        usePointsCountUpAnimation,
        roundedCountryContainer,
        boardAnimationMode,
        douzePointsAnimationMode,
        douzeOptions: activeDouzeOptions,
        voteIntroLook,
        themeSounds: formSounds,
        fontAlias: payloadFontAlias,
        fontId: payloadFontId,
        scoreboardFontAlias: payloadScoreboardFontAlias,
        scoreboardFontId: payloadScoreboardFontId,
      });
      const sourceFingerprint = themeContentFingerprint({
        baseThemeYear: initialTheme.baseThemeYear,
        hue: initialTheme.hue,
        shadeValue: initialTheme.shadeValue ?? 60,
        overrides: initialTheme.overrides,
        background: initialTheme.backgroundImageUrl || '',
        backgroundPortrait: initialTheme.backgroundImagePortraitUrl || '',
        backgroundVideo: initialTheme.backgroundVideoUrl || '',
        pointsContainerShape: srcSpecifics.pointsContainerShape,
        lastPointsPosition: srcSpecifics.lastPointsPosition,
        uppercaseEntryName: srcSpecifics.uppercaseEntryName,
        juryActivePointsUnderline: srcSpecifics.juryActivePointsUnderline,
        isJuryPointsPanelRounded: srcSpecifics.isJuryPointsPanelRounded,
        flagShape: srcSpecifics.flagShape,
        usePointsCountUpAnimation: srcSpecifics.usePointsCountUpAnimation,
        roundedCountryContainer: srcSpecifics.roundedCountryContainer,
        boardAnimationMode: srcSpecifics.boardAnimationMode,
        douzePointsAnimationMode: srcSpecifics.douzePointsAnimationMode,
        douzeOptions: srcSpecifics.douzeOptions,
        voteIntroLook: srcSpecifics.voteIntroLook,
        themeSounds: initialTheme.themeSounds,
        fontAlias: normalizeFontAlias(srcSpecifics.fontAlias),
        fontId: initialTheme.fontId,
        scoreboardFontAlias: initialTheme.scoreboardFontAlias,
        scoreboardFontId: initialTheme.scoreboardFontId,
      });

      if (formFingerprint === sourceFingerprint) {
        toast.error(t('widgets.themes.remixNeedsChange'));

        return;
      }
    }

    // Build payload with only non-default values for theme-specific options
    const buildThemePayload = (isUpdate = false) => {
      const defaultThemeSpecifics =
        resolveThemeSpecificsForBaseThemeYear(baseThemeYear);
      const payload: any = {
        name,
        description,
        baseThemeYear,
        hue,
        shadeValue: hsva.v,
        isPublic,
        backgroundImageUrl,
        overrides,
        fontAlias: payloadFontAlias,
      };

      // Portrait image: like the video below, a picked file uploads after the
      // save; otherwise the link goes only when it changed, '' removing it.
      if (!portraitFile) {
        const nextPortraitUrl = backgroundPortraitUrl.trim();

        if (isUpdate && initialTheme) {
          if (
            nextPortraitUrl !== (initialTheme.backgroundImagePortraitUrl || '')
          ) {
            payload.backgroundImagePortraitUrl = nextPortraitUrl;
          }
        } else if (nextPortraitUrl) {
          payload.backgroundImagePortraitUrl = nextPortraitUrl;
        }
      }

      // Background video: a picked file is uploaded after the save (and
      // replaces whatever was there); otherwise send the link only when it
      // changed, '' removing it. Sending back an uploaded video's own URL
      // would keep it too, but there's no need to.
      if (!videoFile) {
        const nextVideoUrl = backgroundVideoUrl.trim();

        if (isUpdate && initialTheme) {
          if (nextVideoUrl !== (initialTheme.backgroundVideoUrl || '')) {
            payload.backgroundVideoUrl = nextVideoUrl;
          }
        } else if (nextVideoUrl) {
          payload.backgroundVideoUrl = nextVideoUrl;
        }
      }

      if (isUpdate && initialTheme) {
        if (themeGroupId) {
          payload.groupId = themeGroupId;
        } else if (initialTheme.groupId) {
          payload.groupId = null;
        }
      } else if (themeGroupId) {
        payload.groupId = themeGroupId;
      }

      // Custom font refs: on update, `null` clears a slot the theme had before;
      // on create only set values are sent. Another user's font id (remix) is
      // forked into this user's library server-side.
      if (isUpdate && initialTheme) {
        payload.fontId =
          payloadFontId ?? (initialTheme.fontId ? null : undefined);
        payload.scoreboardFontAlias =
          payloadScoreboardFontAlias ??
          (initialTheme.scoreboardFontAlias ? null : undefined);
        payload.scoreboardFontId =
          payloadScoreboardFontId ??
          (initialTheme.scoreboardFontId ? null : undefined);
      } else {
        if (payloadFontId) payload.fontId = payloadFontId;
        if (payloadScoreboardFontAlias) {
          payload.scoreboardFontAlias = payloadScoreboardFontAlias;
        }
        if (payloadScoreboardFontId) {
          payload.scoreboardFontId = payloadScoreboardFontId;
        }
      }

      // For updates, we need to explicitly handle reverting to defaults
      if (isUpdate && initialTheme) {
        const hasCustomPointsContainerShape =
          (initialTheme.pointsContainerShape !== undefined &&
            initialTheme.pointsContainerShape !== null) ||
          (initialTheme.themeSpecifics?.pointsContainerShape !== undefined &&
            initialTheme.themeSpecifics?.pointsContainerShape !== null);
        const hasCustomLastPointsPosition =
          (initialTheme.lastPointsPosition !== undefined &&
            initialTheme.lastPointsPosition !== null) ||
          (initialTheme.themeSpecifics?.lastPointsPosition !== undefined &&
            initialTheme.themeSpecifics?.lastPointsPosition !== null);
        const hasCustomUppercaseEntryName =
          (initialTheme.uppercaseEntryName !== undefined &&
            initialTheme.uppercaseEntryName !== null) ||
          (initialTheme.themeSpecifics?.uppercaseEntryName !== undefined &&
            initialTheme.themeSpecifics?.uppercaseEntryName !== null);
        const hasCustomJuryActivePointsUnderline =
          (initialTheme.juryActivePointsUnderline !== undefined &&
            initialTheme.juryActivePointsUnderline !== null) ||
          (initialTheme.themeSpecifics?.juryActivePointsUnderline !==
            undefined &&
            initialTheme.themeSpecifics?.juryActivePointsUnderline !== null);
        const hasCustomIsJuryPointsPanelRounded =
          (initialTheme.isJuryPointsPanelRounded !== undefined &&
            initialTheme.isJuryPointsPanelRounded !== null) ||
          (initialTheme.themeSpecifics?.isJuryPointsPanelRounded !==
            undefined &&
            initialTheme.themeSpecifics?.isJuryPointsPanelRounded !== null);
        const hasCustomFlagShape =
          (initialTheme.flagShape !== undefined &&
            initialTheme.flagShape !== null) ||
          (initialTheme.themeSpecifics?.flagShape !== undefined &&
            initialTheme.themeSpecifics?.flagShape !== null);
        const hasCustomUsePointsCountUpAnimation =
          (initialTheme.usePointsCountUpAnimation !== undefined &&
            initialTheme.usePointsCountUpAnimation !== null) ||
          (initialTheme.themeSpecifics?.usePointsCountUpAnimation !==
            undefined &&
            initialTheme.themeSpecifics?.usePointsCountUpAnimation !== null);
        const hasCustomRoundedCountryContainer =
          (initialTheme.roundedCountryContainer !== undefined &&
            initialTheme.roundedCountryContainer !== null) ||
          (initialTheme.themeSpecifics?.roundedCountryContainer !== undefined &&
            initialTheme.themeSpecifics?.roundedCountryContainer !== null);
        const hasCustomBoardAnimationMode =
          (initialTheme.boardAnimationMode !== undefined &&
            initialTheme.boardAnimationMode !== null) ||
          (initialTheme.themeSpecifics?.boardAnimationMode !== undefined &&
            initialTheme.themeSpecifics?.boardAnimationMode !== null);
        const hasCustomDouzePointsAnimationMode =
          (initialTheme.douzePointsAnimationMode !== undefined &&
            initialTheme.douzePointsAnimationMode !== null) ||
          (initialTheme.themeSpecifics?.douzePointsAnimationMode !==
            undefined &&
            initialTheme.themeSpecifics?.douzePointsAnimationMode !== null);
        const hasCustomVoteIntroLook =
          !!initialTheme.voteIntroLook ||
          !!initialTheme.themeSpecifics?.voteIntroLook;

        // If previously had a non-default value but now is default, set to null to delete
        if (
          hasCustomPointsContainerShape &&
          pointsContainerShape === defaultThemeSpecifics.pointsContainerShape
        ) {
          payload.pointsContainerShape = null;
        } else if (
          pointsContainerShape !== defaultThemeSpecifics.pointsContainerShape
        ) {
          payload.pointsContainerShape = pointsContainerShape;
        }

        if (
          hasCustomLastPointsPosition &&
          lastPointsPosition === defaultThemeSpecifics.lastPointsPosition
        ) {
          payload.lastPointsPosition = null;
        } else if (
          lastPointsPosition !== defaultThemeSpecifics.lastPointsPosition
        ) {
          payload.lastPointsPosition = lastPointsPosition;
        }

        if (
          hasCustomUppercaseEntryName &&
          uppercaseEntryName === defaultThemeSpecifics.uppercaseEntryName
        ) {
          payload.uppercaseEntryName = null;
        } else if (
          uppercaseEntryName !== defaultThemeSpecifics.uppercaseEntryName
        ) {
          payload.uppercaseEntryName = uppercaseEntryName;
        }
        if (
          hasCustomJuryActivePointsUnderline &&
          juryActivePointsUnderline ===
            defaultThemeSpecifics.juryActivePointsUnderline
        ) {
          payload.juryActivePointsUnderline = null;
        } else if (
          juryActivePointsUnderline !==
          defaultThemeSpecifics.juryActivePointsUnderline
        ) {
          payload.juryActivePointsUnderline = juryActivePointsUnderline;
        }

        if (
          hasCustomIsJuryPointsPanelRounded &&
          isJuryPointsPanelRounded ===
            defaultThemeSpecifics.isJuryPointsPanelRounded
        ) {
          payload.isJuryPointsPanelRounded = null;
        } else if (
          isJuryPointsPanelRounded !==
          defaultThemeSpecifics.isJuryPointsPanelRounded
        ) {
          payload.isJuryPointsPanelRounded = isJuryPointsPanelRounded;
        }

        if (
          hasCustomFlagShape &&
          flagShape === defaultThemeSpecifics.flagShape
        ) {
          payload.flagShape = null;
        } else if (flagShape !== defaultThemeSpecifics.flagShape) {
          payload.flagShape = flagShape;
        }

        if (
          hasCustomUsePointsCountUpAnimation &&
          usePointsCountUpAnimation ===
            defaultThemeSpecifics.usePointsCountUpAnimation
        ) {
          payload.usePointsCountUpAnimation = null;
        } else if (
          usePointsCountUpAnimation !==
          defaultThemeSpecifics.usePointsCountUpAnimation
        ) {
          payload.usePointsCountUpAnimation = usePointsCountUpAnimation;
        }

        if (
          hasCustomRoundedCountryContainer &&
          roundedCountryContainer ===
            defaultThemeSpecifics.roundedCountryContainer
        ) {
          payload.roundedCountryContainer = null;
        } else if (
          roundedCountryContainer !==
          defaultThemeSpecifics.roundedCountryContainer
        ) {
          payload.roundedCountryContainer = roundedCountryContainer;
        }

        if (
          hasCustomBoardAnimationMode &&
          boardAnimationMode === defaultThemeSpecifics.boardAnimationMode
        ) {
          payload.boardAnimationMode = null;
        } else if (
          boardAnimationMode !== defaultThemeSpecifics.boardAnimationMode
        ) {
          payload.boardAnimationMode = boardAnimationMode;
        }

        if (
          hasCustomDouzePointsAnimationMode &&
          douzePointsAnimationMode ===
            defaultThemeSpecifics.douzePointsAnimationMode
        ) {
          payload.douzePointsAnimationMode = null;
        } else if (
          douzePointsAnimationMode !==
          defaultThemeSpecifics.douzePointsAnimationMode
        ) {
          payload.douzePointsAnimationMode = douzePointsAnimationMode;
        }

        if (voteIntroLook !== defaultThemeSpecifics.voteIntroLook) {
          payload.voteIntroLook = voteIntroLook;
        } else if (hasCustomVoteIntroLook) {
          payload.voteIntroLook = null;
        }

        if (activeDouzeOptions) {
          payload.douzeOptions = activeDouzeOptions;
        } else if (initialTheme.douzeOptions) {
          payload.douzeOptions = null;
        }
      } else {
        // For creates, only include if different from defaults
        if (
          pointsContainerShape !== defaultThemeSpecifics.pointsContainerShape
        ) {
          payload.pointsContainerShape = pointsContainerShape;
        }
        if (lastPointsPosition !== defaultThemeSpecifics.lastPointsPosition) {
          payload.lastPointsPosition = lastPointsPosition;
        }
        if (uppercaseEntryName !== defaultThemeSpecifics.uppercaseEntryName) {
          payload.uppercaseEntryName = uppercaseEntryName;
        }
        if (
          juryActivePointsUnderline !==
          defaultThemeSpecifics.juryActivePointsUnderline
        ) {
          payload.juryActivePointsUnderline = juryActivePointsUnderline;
        }
        if (
          isJuryPointsPanelRounded !==
          defaultThemeSpecifics.isJuryPointsPanelRounded
        ) {
          payload.isJuryPointsPanelRounded = isJuryPointsPanelRounded;
        }
        if (flagShape !== defaultThemeSpecifics.flagShape) {
          payload.flagShape = flagShape;
        }
        if (
          usePointsCountUpAnimation !==
          defaultThemeSpecifics.usePointsCountUpAnimation
        ) {
          payload.usePointsCountUpAnimation = usePointsCountUpAnimation;
        }
        if (
          roundedCountryContainer !==
          defaultThemeSpecifics.roundedCountryContainer
        ) {
          payload.roundedCountryContainer = roundedCountryContainer;
        }
        if (boardAnimationMode !== defaultThemeSpecifics.boardAnimationMode) {
          payload.boardAnimationMode = boardAnimationMode;
        }
        if (
          douzePointsAnimationMode !==
          defaultThemeSpecifics.douzePointsAnimationMode
        ) {
          payload.douzePointsAnimationMode = douzePointsAnimationMode;
        }
        if (voteIntroLook !== defaultThemeSpecifics.voteIntroLook) {
          payload.voteIntroLook = voteIntroLook;
        }
        if (activeDouzeOptions) {
          payload.douzeOptions = activeDouzeOptions;
        }
      }

      const themeSoundsPatch: Record<
        string,
        { url: string; delayMs?: number } | null
      > = {};

      for (const event of THEME_SOUND_EVENTS) {
        if (soundFiles[event]) continue;
        const trimmed = soundUrls[event].trim();
        const hadInitial = !!initialTheme?.themeSounds?.[event]?.url;

        if (!trimmed) {
          if (isUpdate && initialTheme && hadInitial) {
            themeSoundsPatch[event] = null;
          }
          continue;
        }
        const d = soundDelaySecondsInputToMs(soundDelaySecText[event]);

        themeSoundsPatch[event] =
          d > 0 ? { url: trimmed, delayMs: d } : { url: trimmed };
      }
      if (Object.keys(themeSoundsPatch).length > 0) {
        payload.themeSounds = themeSoundsPatch;
      }

      return payload;
    };

    try {
      if (isEditMode && initialTheme) {
        // Update existing theme
        let updated = await updateTheme({
          id: initialTheme._id,
          ...buildThemePayload(true),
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
          const f = soundFiles[event];

          if (f) {
            updated = await uploadThemeSound({
              id: updated._id,
              eventId: event,
              file: f,
            });
          }
        }

        const uploadedSoundDelayPatch: Record<
          string,
          { url: string; delayMs?: number }
        > = {};

        for (const event of THEME_SOUND_EVENTS) {
          if (!soundFiles[event]) continue;
          const u = updated.themeSounds?.[event]?.url?.trim();

          if (!u) continue;
          const d = soundDelaySecondsInputToMs(soundDelaySecText[event]);

          if (d > 0) uploadedSoundDelayPatch[event] = { url: u, delayMs: d };
        }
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
          ...buildThemePayload(),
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
          const f = soundFiles[event];

          if (f) {
            created = await uploadThemeSound({
              id: created._id,
              eventId: event,
              file: f,
            });
          }
        }

        const createdSoundDelayPatch: Record<
          string,
          { url: string; delayMs?: number }
        > = {};

        for (const event of THEME_SOUND_EVENTS) {
          if (!soundFiles[event]) continue;
          const u = created.themeSounds?.[event]?.url?.trim();

          if (!u) continue;
          const d = soundDelaySecondsInputToMs(soundDelaySecText[event]);

          if (d > 0) createdSoundDelayPatch[event] = { url: u, delayMs: d };
        }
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

      onClose();
    } catch (error: any) {
      toastAxiosError(error, 'Failed to save theme');
    }
  };

  const handleFileChange = async (file: File | null) => {
    if (!file) return;

    const { isValid, error } = await imageUpload.validateAndSetFile(file);

    if (isValid) {
      setUploadedFile(file);
      setBackgroundImageUrl('');
    } else if (error) {
      toast.error(error);
    }
  };

  const handlePickPortrait = async (file: File) => {
    const { isValid, error } = await portraitUpload.validateAndSetFile(file);

    if (isValid) {
      setPortraitFile(file);
      setBackgroundPortraitUrl('');
    } else if (error) {
      toast.error(error);
    }
  };

  const handlePortraitUrlChange = (url: string) => {
    setBackgroundPortraitUrl(url);
    setPortraitFile(null);
    portraitUpload.clear();
  };

  const handleRemovePortrait = () => {
    setBackgroundPortraitUrl('');
    setPortraitFile(null);
    portraitUpload.clear();
  };

  // An uploaded video sets the background image to its first frame; another
  // image can still be picked afterwards.
  const handlePickVideo = (file: File, firstFrame: File) => {
    setVideoFile(file);
    setBackgroundVideoUrl('');
    setVideoLinkFailed(false);
    void handleFileChange(firstFrame);
  };

  const handleVideoUrlChange = (url: string) => {
    setBackgroundVideoUrl(url);
    setVideoFile(null);
    setVideoLinkFailed(false);
  };

  const handleRemoveVideo = () => {
    setVideoFile(null);
    setBackgroundVideoUrl('');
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
    isUploadingVideo;

  const displayBg = uploadedFile ? imageUpload.base64 : backgroundImageUrl;
  const portraitPreviewSrc = portraitFile
    ? portraitUpload.base64
    : !checkPortraitBgLink(backgroundPortraitUrl)
    ? backgroundPortraitUrl.trim() || null
    : null;

  const [activeTab, setActiveTab] = useState<ThemeTab>('identity');
  // The Colors tab's open group: on Leader or Voting country, the preview
  // shows that row.
  const [colorCategory, setColorCategory] = useState('jury');
  const [isMobilePreviewOpen, setIsMobilePreviewOpen] = useState(true);
  const activeTabIndex = TAB_ORDER.indexOf(activeTab);

  // Reset the tab to the start whenever the modal (re)opens.
  useEffect(() => {
    if (isOpen) setActiveTab('identity');
  }, [isOpen]);

  const changeTab = (value: ThemeTab) => {
    if (value === activeTab) return;
    // Stop any in-flight sound preview when leaving the Sound tab (its controls
    // unmount, so the audio would otherwise keep playing with no way to pause).
    if (activeTab === 'sound') stopSoundPreview();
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

  const previewItem = (
    <ThemePreviewCountryItem
      backgroundImage={displayBg}
      backgroundVideo={videoPreviewSrc}
      onBackgroundVideoError={() => {
        if (!videoFile) setVideoLinkFailed(true);
      }}
      // Debounced like the injected preview vars so the preview subtree (with
      // its countup/gsap children) re-renders ~25x/s while dragging a swatch,
      // not on every pointer-move. The swatch grid still uses live `overrides`.
      overrides={debouncedOverrides}
      baseThemeYear={baseThemeYear}
      uppercaseEntryName={uppercaseEntryName}
      juryActivePointsUnderline={juryActivePointsUnderline}
      pointsContainerShape={pointsContainerShape}
      lastPointsPosition={lastPointsPosition}
      flagShape={flagShape}
      isJuryPointsPanelRounded={isJuryPointsPanelRounded}
      usePointsCountUpAnimation={usePointsCountUpAnimation}
      roundedCountryContainer={roundedCountryContainer}
      douzePointsAnimationMode={douzePointsAnimationMode}
      douzeOptions={activeDouzeOptions}
      replayDouzeKey={douzeReplay}
      previewRow={
        activeTab === 'colors' &&
        (colorCategory === 'leader' || colorCategory === 'votingCountry')
          ? colorCategory
          : null
      }
    />
  );

  return (
    <FramedModal
      dataTheme="custom-preview"
      isOpen={isOpen}
      onClose={onClickOutside}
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
        <ModalBottomContent
          className="dp-frame-foot"
          onClose={onClose}
          onSave={handleSave}
          isSaving={isSaving}
          saveButtonDisabled={offline}
        />
      }
      overlayClassName="!z-[1002]"
      widthClassName="2cols:!w-[min(100%,1000px)] 2cols:!max-w-[1000px]"
      heightClassName="2cols:!h-[calc(100dvh-240px)] 2cols:!max-h-[720px] 2cols:!min-h-[400px]"
    >
      <div className="flex min-h-0 flex-1 flex-col px-4 pt-3 2cols:px-[22px] 2cols:pt-4">
        {/* Body */}
        <div className="flex flex-col sm:flex-row sm:gap-6 gap-2 flex-1 min-h-0">
          {/* Mobile preview strip (collapsible) */}
          <div className="sm:hidden flex-shrink-0">
            <div className="bg-primary-800/80 border border-white/10 rounded-xl overflow-hidden">
              <button
                type="button"
                onClick={() => setIsMobilePreviewOpen((o) => !o)}
                className="w-full px-3 py-2 flex items-center justify-between"
              >
                <span className="text-xs font-bold text-white/70 uppercase tracking-wider">
                  {t('common.preview')}
                </span>
                <span
                  className={`text-white/70 transition-transform duration-[400ms] text-xs ${
                    isMobilePreviewOpen ? 'rotate-90' : ''
                  }`}
                >
                  <ArrowIcon className="w-5 h-5" />
                </span>
              </button>
              <div
                className={`grid transition-all duration-[400ms] ${
                  isMobilePreviewOpen
                    ? 'grid-rows-[1fr] opacity-100'
                    : 'grid-rows-[0fr] opacity-0'
                }`}
              >
                <div className="overflow-hidden">
                  <div className="px-3 pb-3">{previewItem}</div>
                </div>
              </div>
            </div>
          </div>

          {/* Left Column - active tab content */}
          <div className="space-y-2.5 overflow-y-auto narrow-scrollbar md:pr-2 sm:pb-4 flex-1 min-w-0 min-h-0">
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
                      setName(e.target.value);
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
                      onChange={setThemeGroupId}
                      label={t('widgets.themes.groups.groupLabel')}
                      id="theme-group-select"
                      withIndicator={false}
                      selectClassName="!shadow-none"
                      labelClassName="!text-base mb-1"
                      dataTheme="custom-preview"
                    />
                  </div>
                )}

                <TextareaField
                  id="themeDesc"
                  label={t('common.description')}
                  placeholder={t('common.optionalDescription')}
                  textareaProps={{
                    value: description,
                    onChange: (e) => setDescription(e.target.value),
                  }}
                />

                <Checkbox
                  id="isPublic"
                  label={t('widgets.themes.makeThemePublic')}
                  labelClassName="w-full !px-0 !pt-1 !items-start"
                  checked={isPublic}
                  onChange={(e) => setIsPublic(e.target.checked)}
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
                    onChange={handleBaseThemeYearChange}
                    id="baseTheme-select-box"
                    label={t('widgets.themes.baseTheme')}
                    className="sm:w-[130px] w-[110px]"
                    dataTheme="custom-preview"
                  />

                  <FontPickerField
                    id="interface-font-select"
                    label={t('widgets.themes.interfaceFont')}
                    slot="ui"
                    value={uiFont}
                    onChange={handleUiFontChange}
                    className="sm:w-[260px] w-full"
                  />
                  <p className="text-white/50 text-xs basis-full mt-0.5">
                    {t('widgets.themes.baseThemeCascadeHint')}
                  </p>
                </div>

                <div className="space-y-2">
                  <Checkbox
                    id="scoreboard-font-same"
                    label={t('widgets.themes.fonts.sameAsInterface')}
                    labelClassName="w-full !px-0 !pt-1 !items-start"
                    checked={scoreboardMode === 'same'}
                    onChange={(e) =>
                      handleScoreboardModeChange(e.target.checked)
                    }
                  />
                  {scoreboardMode === 'custom' && (
                    <div className="flex gap-3 items-end flex-wrap">
                      <FontPickerField
                        id="scoreboard-font-select"
                        label={t('widgets.themes.fonts.scoreboardFont')}
                        slot="scoreboard"
                        value={scoreboardFont}
                        onChange={setScoreboardFont}
                        className="sm:w-[260px] w-full"
                      />
                      <p className="text-white/50 text-xs basis-full mt-0.5">
                        {t('widgets.themes.fonts.scoreboardHint')}
                      </p>
                    </div>
                  )}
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
                          setBackgroundImageUrl('');
                          setUploadedFile(null);
                          imageUpload.clear();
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
                        setBackgroundImageUrl(e.target.value);
                        setUploadedFile(null);
                        imageUpload.clear();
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
                  onChange={(e) => setUppercaseEntryName(e.target.checked)}
                />
                <Checkbox
                  id="jury-active-points-underline"
                  label={t(
                    'widgets.themes.visualDetails.juryActivePointsUnderline',
                  )}
                  labelClassName="w-full !px-0 !pt-1 !items-start"
                  checked={juryActivePointsUnderline}
                  onChange={(e) =>
                    setJuryActivePointsUnderline(e.target.checked)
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
                    setIsJuryPointsPanelRounded(e.target.checked)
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
                    setUsePointsCountUpAnimation(e.target.checked)
                  }
                />
                <Checkbox
                  id="rounded-country-container"
                  label={t(
                    'widgets.themes.visualDetails.roundedCountryContainer',
                  )}
                  labelClassName="w-full !px-0 !pt-1 !items-start"
                  checked={roundedCountryContainer}
                  onChange={(e) => setRoundedCountryContainer(e.target.checked)}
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
                      setBoardAnimationMode(value as BoardAnimationMode)
                    }
                    id="board-animation-mode-select"
                    label={t('widgets.themes.visualDetails.boardAnimation')}
                    dataTheme="custom-preview"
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
                      setDouzePointsAnimationMode(
                        value as DouzePointsAnimationMode,
                      )
                    }
                    id="douze-points-animation-mode-select"
                    label={t(
                      'widgets.themes.visualDetails.douzePointsAnimation',
                    )}
                    dataTheme="custom-preview"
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
                      setPointsContainerShape(
                        value as 'triangle' | 'square' | 'transparent',
                      )
                    }
                    id="points-container-shape-select"
                    label={t(
                      'widgets.themes.visualDetails.pointsContainerShapes.title',
                    )}
                    dataTheme="custom-preview"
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
                    onChange={(value) => setFlagShape(value as FlagShape)}
                    id="flag-shape-select"
                    label={t('widgets.themes.visualDetails.flagShapes.title')}
                    dataTheme="custom-preview"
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
                        setLastPointsPosition(value as LastPointsPosition)
                      }
                      id="last-points-position-select"
                      label={t(
                        'widgets.themes.visualDetails.lastPointsPositions.title',
                      )}
                      dataTheme="custom-preview"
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
                      setVoteIntroLook(value as VoteIntroLook)
                    }
                    id="vote-intro-look-select"
                    label={t('simulation.voteIntro.title')}
                    className="min-w-0 flex-1"
                    dataTheme="custom-preview"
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
                    setDouzeOptions(next);
                    setDouzeReplay((n) => n + 1);
                  }}
                  overrides={overrides}
                  defaultColors={defaultColors}
                  onOverridesChange={(next) => {
                    setOverrides(next);
                    setDouzeReplay((n) => n + 1);
                  }}
                />
              </div>
            )}
            {activeTab === 'colors' && (
              <ColorOverridesSection
                defaultColors={defaultColors}
                overrides={overrides}
                onChange={setOverrides}
                initialCategory={colorCategory}
                onCategoryChange={setColorCategory}
              />
            )}
            {activeTab === 'sound' && (
              <CustomizeThemeSoundEffectsSection
                soundUrls={soundUrls}
                setSoundUrls={setSoundUrls}
                soundFiles={soundFiles}
                setSoundFiles={setSoundFiles}
                soundDelaySecText={soundDelaySecText}
                setSoundDelaySecText={setSoundDelaySecText}
                soundDragOver={soundDragOver}
                handleSoundDrag={handleSoundDrag}
                handleSoundRowDragEnter={handleSoundRowDragEnter}
                handleSoundRowDragLeave={handleSoundRowDragLeave}
                handleSoundRowDrop={handleSoundRowDrop}
                soundPreviewState={soundPreviewState}
                stopSoundPreview={stopSoundPreview}
                toggleSoundPreview={toggleSoundPreview}
                handleSoundFilePick={handleSoundFilePick}
              />
            )}
          </div>

          {/* Right Column - Preview (desktop only) */}
          <div className="hidden sm:flex sm:space-y-4 space-y-2 sm:h-full flex-col lg:basis-[38%] md:basis-[45%] sm:basis-[46%] sm:shrink-0 sm:grow-0 min-w-0">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold text-white">
                {t('common.preview')}
              </h3>

              <Tooltip
                dataTheme="custom-preview"
                content={
                  <div className="font-medium">
                    <p>{t('widgets.themes.previewStatesTooltipIntro')}</p>
                    {t.rich('widgets.themes.previewStatesTooltipStates', {
                      list: (chunks) => (
                        <ul className="list-disc list-inside">{chunks}</ul>
                      ),
                      item: (chunks) => <li>{chunks}</li>,
                      strong: (chunks) => <strong>{chunks}</strong>,
                    })}
                  </div>
                }
                position="right"
              />
            </div>
            <div className="flex-1 sm:min-h-[400px]">{previewItem}</div>
          </div>
        </div>
      </div>
    </FramedModal>
  );
};

export default CustomizeThemeModal;
