'use client';

import { Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useRef, useState } from 'react';

import { FontsBack, ShareSwitch } from './FontDetails';
import { useFileDrop } from './useFileDrop';

import {
  FONT_ACCEPT_ATTR,
  FONT_MAX_FILE_MB,
  useUploadFontMutation,
} from '@/api/fonts';
import SignInButtons from '@/components/common/SignInButtons';
import { parseAxiosError } from '@/helpers/parseAxiosError';
import { useFontFilesValidation } from '@/hooks/useFontFilesValidation';
import { useIsOffline } from '@/state/connectivityStore';
import { useAuthStore } from '@/state/useAuthStore';
import type { FontUploadResponse } from '@/types/font';

interface FontUploadProps {
  /**
   * Dropped on the list: uploaded right away, and private, since nobody has
   * read the line about sharing yet. The switch is on the next screen.
   */
  files?: File[];
  onBack: () => void;
  onUploaded: (result: FontUploadResponse) => void;
}

/** The drop area for a new font: up to four files, or one variable font. */
const FontUpload: React.FC<FontUploadProps> = ({
  files,
  onBack,
  onUploaded,
}) => {
  const t = useTranslations('widgets.themes.fonts');
  const user = useAuthStore((s) => s.user);
  const offline = useIsOffline();
  const { validate } = useFontFilesValidation();
  const uploadFont = useUploadFontMutation();
  const [isShared, setIsShared] = useState(!files);
  const [progress, setProgress] = useState<number | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  const upload = async (picked: File[]) => {
    if (progress !== null || picked.length === 0 || !user || offline) return;

    const { valid, errors: problems } = validate(picked);

    setErrors(problems);
    if (valid.length === 0) return;

    setProgress(0);
    try {
      onUploaded(
        await uploadFont.mutateAsync({
          files: valid,
          isPublic: isShared,
          onUploadProgress: ({ percent }) => setProgress(percent),
        }),
      );
    } catch (error) {
      setErrors([parseAxiosError(error) || t('uploadFailed')]);
      setProgress(null);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const droppedRef = useRef(files);
  const uploadRef = useRef(upload);

  uploadRef.current = upload;
  useEffect(() => {
    const dropped = droppedRef.current;

    // Once, also under Strict Mode's second run of the effect.
    droppedRef.current = undefined;
    if (dropped) void uploadRef.current(dropped);
  }, []);

  const drop = useFileDrop((dropped) => void upload(dropped));
  const isUploading = progress !== null;

  return (
    <div className="dp-fonts flex flex-col pb-5">
      <FontsBack onBack={onBack} />

      {user ? (
        <>
          <button
            type="button"
            {...drop.handlers}
            onClick={() => inputRef.current?.click()}
            disabled={isUploading || offline}
            className={`dp-font-drop mt-2 ${drop.isOver ? 'is-over' : ''}`}
          >
            <Upload className="size-7 text-accent" aria-hidden />
            {isUploading ? (
              <>
                <b aria-live="polite">
                  {progress < 100
                    ? t('uploading', { percent: progress })
                    : t('processing')}
                </b>
                <span className="dp-font-progress">
                  <i
                    className="dp-font-progress-bar"
                    style={{ width: `${progress}%` }}
                  />
                </span>
              </>
            ) : (
              <>
                <b>{t('dropTitle')}</b>
                <span>{t('dropFiles')}</span>
                <span>{t('dropFormats', { maxMb: FONT_MAX_FILE_MB })}</span>
                <span className="dp-act dp-font-choose">
                  {t('chooseFiles')}
                </span>
              </>
            )}
          </button>
          <input
            ref={inputRef}
            type="file"
            multiple
            accept={FONT_ACCEPT_ATTR}
            className="hidden"
            onChange={(e) => void upload(Array.from(e.target.files ?? []))}
          />
          {errors.map((error) => (
            <p key={error} role="alert" className="dp-font-error">
              {error}
            </p>
          ))}
          <ShareSwitch
            isOn={isShared}
            onChange={setIsShared}
            disabled={isUploading}
          />
        </>
      ) : (
        <div className="flex flex-col items-center gap-5 px-4 py-9 text-center">
          <p className="max-w-[40ch] text-[14px] font-semibold leading-[1.5] text-white/75 text-balance">
            {t('signInForYours')}
          </p>
          <SignInButtons />
        </div>
      )}
    </div>
  );
};

export default FontUpload;
