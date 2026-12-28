'use client';
import { useTranslations } from 'next-intl';
import React, { useRef, useState } from 'react';

import Image from 'next/image';

import { UploadIcon } from '@/assets/icons/UploadIcon';
import Button from '@/components/common/Button';
import { toast } from '@/helpers/toast';
import { useImageUpload } from '@/hooks/useImageUpload';

/** The saved banner's URL, or an image picked in its place. */
export type BannerValue = string | File;

interface BannerFieldProps {
  value: BannerValue | null;
  onChange: (value: BannerValue | null) => void;
}

/**
 * A contest's banner, the background of its card in the library
 * (docs/contest-logo.md §1). Uploaded as it is; only changes `value`, the
 * dialog's own button saves.
 */
const BannerField: React.FC<BannerFieldProps> = ({ value, onChange }) => {
  const t = useTranslations();
  const tDialog = useTranslations('widgets.contests.saveDialog');
  const fileRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const { base64, validateAndSetFile } = useImageUpload({ maxSizeInMB: 1.5 });
  const src = typeof value === 'string' ? value : value && base64;

  const pick = async (file: File | null | undefined) => {
    if (!file) return;
    const { isValid, error } = await validateAndSetFile(file);

    if (isValid) onChange(file);
    else if (error) toast.error(error);
  };

  const stopDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div role="group" aria-label={t('contestLogo.banner')} className="pt-1">
      <p className="px-1 text-[13px] font-extrabold">
        {t('contestLogo.banner')}
      </p>
      <p className="px-1 mt-0.5 text-[12.5px] font-semibold text-white/75">
        {t('contestLogo.bannerHint')}
      </p>
      <input
        ref={fileRef}
        type="file"
        accept="image/png, image/jpeg, image/webp, image/svg+xml"
        onChange={(e) => {
          void pick(e.target.files?.[0]);
          // The same file can be picked again.
          e.target.value = '';
        }}
        className="hidden"
        tabIndex={-1}
        aria-hidden="true"
      />
      {src ? (
        <div className="mt-2 flex flex-col gap-2">
          <Image
            src={src}
            alt={t('contestLogo.banner')}
            className="h-20 w-full max-w-[240px] rounded-[10px] object-cover"
            width={240}
            height={80}
            unoptimized
          />
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="surface"
              label={tDialog('logoReplace')}
              onClick={() => fileRef.current?.click()}
            />
            <Button
              size="sm"
              variant="surface"
              label={tDialog('logoRemove')}
              onClick={() => onChange(null)}
            />
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          onDragEnter={(e) => {
            stopDrag(e);
            if (e.dataTransfer.items?.length) setIsDragOver(true);
          }}
          onDragLeave={(e) => {
            stopDrag(e);
            setIsDragOver(false);
          }}
          onDragOver={stopDrag}
          onDrop={(e) => {
            stopDrag(e);
            setIsDragOver(false);
            void pick(e.dataTransfer.files?.[0]);
          }}
          className={`mt-2 w-full flex flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-4 text-[13px] font-semibold text-white/85 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
            isDragOver
              ? 'border-accent bg-white/[0.06]'
              : 'border-[var(--hair-2)] hover:border-white/30 hover:bg-white/[0.04]'
          }`}
        >
          <UploadIcon
            className="size-6 text-white/85 pointer-events-none"
            aria-hidden="true"
          />
          <span className="pointer-events-none text-center">
            {t('common.dragAndDropOrClickToUpload')}
          </span>
        </button>
      )}
    </div>
  );
};

export default BannerField;
