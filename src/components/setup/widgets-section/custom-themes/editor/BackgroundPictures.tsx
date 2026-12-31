import { Link2, Smartphone, Trash2, Upload, Video, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useId, useRef, useState } from 'react';

import type { BackgroundSlot } from '../draft/model';
import { useThemeDraft, useThemeDraftStore } from '../draft/ThemeDraftProvider';

import {
  IMAGE_ACCEPT,
  IMAGE_MAX_MB,
  imageProblem,
  isUploaded,
  linkProblemKey,
  VIDEO_PROBLEM_KEYS,
} from './backgroundFiles';
import { editionShortName } from './editionName';
import SectionGroup from './SectionGroup';
import { useDraftEdits } from './useDraftEdits';

import AnchoredMenu from '@/components/common/AnchoredMenu';
import {
  Field,
  INPUT_CLASS,
} from '@/components/setup/widgets-section/contests/dialogFields';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { playHaptic } from '@/native/haptics';
import {
  BACKGROUND_VIDEO_ACCEPT,
  BACKGROUND_VIDEO_MAX_MB,
  BACKGROUND_VIDEO_MAX_SECONDS,
} from '@/theme/backgroundVideo/backgroundVideoRules';
import { readBackgroundVideo } from '@/theme/backgroundVideo/readBackgroundVideo';
import { getThemeBackground } from '@/theme/themes';

const SLOTS: BackgroundSlot[] = ['image', 'portrait', 'video'];

const VIDEO_LIMITS = {
  maxSize: BACKGROUND_VIDEO_MAX_MB,
  maxSeconds: BACKGROUND_VIDEO_MAX_SECONDS,
};

interface PictureProps {
  slot: BackgroundSlot;
  name: string;
  /** Where it comes from, or what's happening to it. */
  source: string;
  /** What the tile shows. */
  image?: string;
  video?: string;
  icon?: React.ReactNode;
  /** Another picture stands in (the phone's crop of the main image). */
  isDimmed?: boolean;
  isEmpty?: boolean;
  isMenuOpen: boolean;
  onOpen: (anchor: HTMLElement) => void;
  onDrop: (file: File) => void;
}

const stop = (e: React.DragEvent) => {
  e.preventDefault();
  e.stopPropagation();
};

const Picture: React.FC<PictureProps> = ({
  slot,
  name,
  source,
  image,
  video,
  icon,
  isDimmed = false,
  isEmpty = false,
  isMenuOpen,
  onOpen,
  onDrop,
}) => {
  const [isOver, setIsOver] = useState(false);

  return (
    <button
      type="button"
      aria-haspopup="menu"
      aria-expanded={isMenuOpen}
      className={`dp-te-media is-${slot} ${isEmpty ? 'is-empty' : ''} ${
        isDimmed ? 'is-dimmed' : ''
      } ${isOver ? 'is-over' : ''}`}
      onClick={(e) => onOpen(e.currentTarget)}
      onDragEnter={(e) => {
        stop(e);
        if (e.dataTransfer.types.includes('Files')) setIsOver(true);
      }}
      onDragOver={stop}
      onDragLeave={(e) => {
        stop(e);
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
          setIsOver(false);
        }
      }}
      onDrop={(e) => {
        stop(e);
        setIsOver(false);
        const file = e.dataTransfer.files?.[0];

        if (file) onDrop(file);
      }}
    >
      <span
        className="dp-te-media-pic"
        style={image ? { backgroundImage: `url("${image}")` } : undefined}
      >
        {video && (
          <video
            key={video}
            // Safari draws no frame until it's asked for one.
            src={`${video}#t=0.1`}
            muted
            playsInline
            preload="metadata"
            aria-hidden
            tabIndex={-1}
          />
        )}
        {icon}
      </span>
      <b>{name}</b>
      <small>{source}</small>
    </button>
  );
};

interface BackgroundPicturesProps {
  /** The linked video couldn't play. */
  hasVideoFailed: boolean;
  /** 0–100 while the picked video uploads. */
  videoPercent: number | null;
}

/**
 * The background's three pictures: the image, another one for phones, and a
 * video. Each opens its menu (upload, link, remove) and takes a dropped file;
 * what's wrong with a file or a link is said under them.
 */
const BackgroundPictures: React.FC<BackgroundPicturesProps> = ({
  hasVideoFailed,
  videoPercent,
}) => {
  const t = useTranslations('widgets.themes');
  const tl = useTranslations('widgets.themes.editor.look');
  const tImage = useTranslations('error.imageUpload');
  const id = useId();
  const isWide = useMediaQuery('(min-width: 900px)');
  const { fileUrls } = useThemeDraftStore();
  const { edit, setBackground, endGesture } = useDraftEdits();
  const backgrounds = useThemeDraft((d) => d.backgrounds);
  const baseThemeYear = useThemeDraft((d) => d.baseThemeYear);
  const [menu, setMenu] = useState<{
    slot: BackgroundSlot;
    anchor: HTMLElement;
  } | null>(null);
  const [linkSlot, setLinkSlot] = useState<BackgroundSlot | null>(null);
  /** A file that was refused, until the next try. */
  const [refusal, setRefusal] = useState<string | null>(null);
  const [isReadingVideo, setIsReadingVideo] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const linkRef = useRef<HTMLInputElement>(null);
  /** The image input serves both images. */
  const imageSlotRef = useRef<'image' | 'portrait'>('image');

  const base = editionShortName(baseThemeYear);
  const hasValue = (slot: BackgroundSlot) =>
    !!backgrounds[slot].file || !!backgrounds[slot].url.trim();
  const srcOf = (slot: BackgroundSlot) => {
    const { file, url } = backgrounds[slot];

    return file ? fileUrls.urlOf(file) : url.trim();
  };
  // A link that can't be saved keeps its field open, whichever is asked for.
  const wrongSlot = SLOTS.find(
    (slot) =>
      linkProblemKey(slot, backgrounds[slot]) ||
      (slot === 'video' && hasVideoFailed && !backgrounds.video.file),
  );
  const openLink = linkSlot ?? wrongSlot ?? null;
  const linkProblem =
    openLink && linkProblemKey(openLink, backgrounds[openLink]);
  const linkText = linkProblem
    ? t(linkProblem)
    : openLink === 'video' && hasVideoFailed
    ? t('backgroundVideo.errorLinkUnplayable')
    : null;

  useEffect(() => {
    if (linkSlot) linkRef.current?.focus();
  }, [linkSlot]);

  const pickImage = (slot: 'image' | 'portrait', file: File) => {
    const problem = imageProblem(file);

    if (problem) {
      setRefusal(
        problem === 'imageType'
          ? tl('imageType')
          : tImage('errorImageTooLarge', { maxSize: IMAGE_MAX_MB }),
      );

      return;
    }
    setRefusal(null);
    setLinkSlot(null);
    setBackground(slot, { file });
  };

  const pickVideo = async (file: File) => {
    if (isReadingVideo) return;

    setRefusal(null);
    setIsReadingVideo(true);
    try {
      const result = await readBackgroundVideo(file);

      if (result.problem) {
        setRefusal(
          t(
            `backgroundVideo.${VIDEO_PROBLEM_KEYS[result.problem]}`,
            VIDEO_LIMITS,
          ),
        );

        return;
      }
      setLinkSlot(null);
      // Its first frame is the image until it plays, and where it can't.
      edit((draft) => ({
        ...draft,
        backgrounds: {
          ...draft.backgrounds,
          image: { url: '', file: result.firstFrame },
          video: { url: '', file },
        },
      }));
    } finally {
      setIsReadingVideo(false);
    }
  };

  const pick = (slot: BackgroundSlot, file: File | undefined) => {
    if (!file) return;
    if (slot === 'video') void pickVideo(file);
    else pickImage(slot, file);
  };

  const sourceOf = (slot: BackgroundSlot): string => {
    const { file, url } = backgrounds[slot];

    if (slot === 'video') {
      if (isReadingVideo) return t('backgroundVideo.reading');
      if (videoPercent !== null) {
        return t('backgroundVideo.uploading', { percent: videoPercent });
      }
      if (file) return file.name;
      if (!url.trim()) return isWide ? tl('noVideo', VIDEO_LIMITS) : tl('none');
    }
    if (file || isUploaded(url)) return tl('yours');
    if (url.trim()) return tl('fromLink');

    return slot === 'image' ? tl('from', { base }) : tl('same');
  };

  const videoSrc =
    hasValue('video') &&
    !linkProblemKey('video', backgrounds.video) &&
    !(hasVideoFailed && !backgrounds.video.file)
      ? srcOf('video')
      : undefined;
  const mainImage = srcOf('image') || getThemeBackground(baseThemeYear);
  const menuItems = () => {
    if (!menu) return [];

    const { slot } = menu;
    const isVideo = slot === 'video';

    return [
      {
        label: tl(isVideo ? 'uploadVideo' : 'uploadImage'),
        description: isVideo
          ? tl('videoLimits', VIDEO_LIMITS)
          : tl('imageLimits', { maxSize: IMAGE_MAX_MB }),
        icon: <Upload className="size-[17px]" aria-hidden />,
        onClick: () => {
          if (isVideo) videoInputRef.current?.click();
          else {
            imageSlotRef.current = slot;
            imageInputRef.current?.click();
          }
        },
      },
      {
        label: tl('useLink'),
        icon: <Link2 className="size-[17px]" aria-hidden />,
        onClick: () => {
          setRefusal(null);
          setLinkSlot(slot);
        },
      },
      ...(hasValue(slot)
        ? [
            {
              label: tl('remove'),
              icon: <Trash2 className="size-[17px]" aria-hidden />,
              onClick: () => {
                playHaptic({ id: 'selection' });
                setRefusal(null);
                setLinkSlot(null);
                setBackground(slot);
              },
            },
          ]
        : []),
    ];
  };

  const pictureProps = (slot: BackgroundSlot) => ({
    slot,
    source: sourceOf(slot),
    isMenuOpen: menu?.slot === slot,
    onOpen: (anchor: HTMLElement) =>
      setMenu(menu?.slot === slot ? null : { slot, anchor }),
    onDrop: (file: File) => pick(slot, file),
  });

  return (
    <SectionGroup title={tl('background')}>
      <div className="dp-te-medias">
        <Picture
          {...pictureProps('image')}
          name={tl('image')}
          image={mainImage}
        />
        <Picture
          {...pictureProps('portrait')}
          name={tl('phones')}
          image={srcOf('portrait') || mainImage}
          isDimmed={!hasValue('portrait')}
          icon={
            hasValue('portrait') ? undefined : (
              <Smartphone className="size-[22px]" aria-hidden />
            )
          }
        />
        <Picture
          {...pictureProps('video')}
          name={tl('video')}
          video={videoSrc}
          isEmpty={!hasValue('video')}
          icon={
            videoSrc ? undefined : <Video className="size-[22px]" aria-hidden />
          }
        />
      </div>
      <input
        ref={imageInputRef}
        type="file"
        accept={IMAGE_ACCEPT}
        className="hidden"
        onChange={(e) => {
          pick(imageSlotRef.current, e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept={BACKGROUND_VIDEO_ACCEPT}
        className="hidden"
        onChange={(e) => {
          pick('video', e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {videoPercent === null &&
        SLOTS.some((slot) => backgrounds[slot].file) && (
          <p className="dp-te-hint mt-[9px]">{tl('uploadsOnSave')}</p>
        )}
      {refusal && (
        <p role="alert" className="dp-te-error">
          {refusal}
        </p>
      )}
      {openLink && (
        <div className="dp-te-linkfield">
          <Field
            label={tl(`linkTo.${openLink}`)}
            htmlFor={`${id}-link`}
            invalid={!!linkText}
            className="min-w-0 flex-1"
          >
            <input
              ref={linkRef}
              id={`${id}-link`}
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              placeholder="https://"
              value={
                backgrounds[openLink].file ? '' : backgrounds[openLink].url
              }
              onChange={(e) =>
                setBackground(
                  openLink,
                  { url: e.target.value },
                  { gesture: `link:${openLink}` },
                )
              }
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                e.currentTarget.blur();
                setLinkSlot(null);
              }}
              onBlur={endGesture}
              aria-invalid={!!linkText || undefined}
              aria-describedby={linkText ? `${id}-link-error` : undefined}
              className={INPUT_CLASS}
            />
          </Field>
          {linkSlot && (
            <button
              type="button"
              className="dp-te-icon"
              aria-label={tl('closeLink')}
              title={tl('closeLink')}
              onClick={() => setLinkSlot(null)}
            >
              <X className="size-[18px]" aria-hidden />
            </button>
          )}
        </div>
      )}
      {linkText && (
        <p id={`${id}-link-error`} role="alert" className="dp-te-error">
          {linkText}
        </p>
      )}
      <AnchoredMenu
        open={!!menu}
        anchor={menu?.anchor ?? null}
        onClose={() => setMenu(null)}
        ariaLabel={menu ? tl(`linkTo.${menu.slot}`) : undefined}
        items={menuItems()}
      />
    </SectionGroup>
  );
};

export default BackgroundPictures;
