import { Smartphone } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useRef, useState } from 'react';

import { UndoIcon } from '@/assets/icons/UndoIcon';
import { UploadIcon } from '@/assets/icons/UploadIcon';
import Button from '@/components/common/Button';
import { Input } from '@/components/Input';
import {
  checkPortraitBgLink,
  type PortraitBgLinkProblem,
} from '@/theme/portraitBackground';

export const PORTRAIT_BG_LINK_PROBLEM_KEYS: Record<
  PortraitBgLinkProblem,
  string
> = {
  https: 'errorHttps',
  invalid: 'errorInvalid',
};

/** The upload types the backend takes (no SVG, unlike the generic hook). */
const PORTRAIT_BG_ACCEPT = 'image/png, image/jpeg, image/webp';

interface PortraitBackgroundFieldProps {
  /** The typed link ('' with a picked file). */
  url: string;
  file: File | null;
  /** What the thumbnail shows: the picked file or the link. */
  previewSrc: string | null;
  /** The main background, shown cropped in the thumbnail while there's none. */
  mainSrc: string | null;
  onPickFile: (file: File) => void;
  onUrlChange: (url: string) => void;
  onRemove: () => void;
}

/**
 * Customize theme → Look: the optional background image for portrait screens
 * (`src/theme/portraitBackground.ts`). Closed, it's one quiet link under the
 * background image; open, a phone-shaped thumbnail (the crop phones get) that
 * picks a file, and a link field.
 */
const PortraitBackgroundField: React.FC<PortraitBackgroundFieldProps> = ({
  url,
  file,
  previewSrc,
  mainSrc,
  onPickFile,
  onUrlChange,
  onRemove,
}) => {
  const t = useTranslations('widgets.themes.portraitBackground');
  const tCommon = useTranslations('common');
  const inputRef = useRef<HTMLInputElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const hasValue = !!file || !!url.trim();
  const linkProblem = file ? null : checkPortraitBgLink(url);

  if (!isOpen && !hasValue) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="w-fit flex items-center gap-2 -ml-2 -mt-1 px-2 py-1.5 rounded-lg text-[13px] font-bold text-white/70 hover:text-white hover:bg-white/[.08] focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      >
        <Smartphone className="size-4" aria-hidden="true" />
        {t('open')}
      </button>
    );
  }

  const thumbSrc = previewSrc || mainSrc;

  const stop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div className="flex gap-3 items-start">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        onDragEnter={(e) => {
          stop(e);
          if (e.dataTransfer.items?.length) setIsDragOver(true);
        }}
        onDragLeave={(e) => {
          stop(e);
          setIsDragOver(false);
        }}
        onDragOver={stop}
        onDrop={(e) => {
          stop(e);
          setIsDragOver(false);
          const dropped = e.dataTransfer.files?.[0];

          if (dropped) onPickFile(dropped);
        }}
        aria-label={t('upload')}
        title={t('upload')}
        className={`relative shrink-0 w-[54px] aspect-[9/16] rounded-lg overflow-hidden bg-cover bg-center border-2 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
          isDragOver
            ? 'border-white'
            : previewSrc
            ? 'border-white/20'
            : 'border-dashed border-white/40'
        }`}
        style={thumbSrc ? { backgroundImage: `url("${thumbSrc}")` } : undefined}
      >
        {!previewSrc && (
          <span className="absolute inset-0 grid place-items-center bg-black/45">
            <UploadIcon className="w-5 h-5 text-white" />
          </span>
        )}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={PORTRAIT_BG_ACCEPT}
        onChange={(e) => {
          const picked = e.target.files?.[0];

          if (picked) onPickFile(picked);
          e.target.value = '';
        }}
        className="hidden"
      />

      <div className="flex-1 min-w-0 space-y-2">
        <div className="flex justify-between items-center gap-2">
          <h4 className="text-sm font-medium text-white">{t('title')}</h4>
          <Button
            variant="secondary"
            className="w-fit pointer-events-auto text-sm !py-1.5 !px-4"
            Icon={<UndoIcon className="w-4 h-4" />}
            onClick={() => {
              onRemove();
              setIsOpen(false);
            }}
            aria-label={t('remove')}
            title={t('remove')}
          />
        </div>
        <p className="text-white/50 text-xs">{t('hint')}</p>
        <Input
          type="url"
          inputMode="url"
          value={file ? '' : url}
          onChange={(e) => onUrlChange(e.target.value)}
          placeholder={tCommon('pasteImageUrl')}
          disabled={!!file}
        />
        {linkProblem && (
          <p className="text-white/70 text-xs">
            {t(PORTRAIT_BG_LINK_PROBLEM_KEYS[linkProblem])}
          </p>
        )}
      </div>
    </div>
  );
};

export default PortraitBackgroundField;
