import { TriangleAlert, Upload } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useEffect, useId, useRef, useState } from 'react';

import {
  SOUND_FILE_ACCEPT,
  SOUND_MAX_MB,
  soundFileProblem,
} from './soundFiles';
import type { SoundSlotDraft } from './soundSlots';

import { useSoundLibraryQuery } from '@/api/soundLibrary';
import Button from '@/components/common/Button';
import { checkSound } from '@/soundLibrary/checkSound';
import { pageLinkSite } from '@/soundLibrary/pageLinks';
import { SOUND_META_CLASS, SOUND_TITLE_CLASS } from '@/soundLibrary/rows';

const PanelError: React.FC<{ id?: string; children: React.ReactNode }> = ({
  id,
  children,
}) => (
  <p
    id={id}
    role="alert"
    className="mt-3 flex items-start gap-2.5 text-[13px] font-semibold leading-snug"
  >
    <TriangleAlert
      className="size-[18px] flex-none text-accent"
      aria-hidden="true"
    />
    {children}
  </p>
);

interface OwnSoundPanelProps {
  onUse: (slot: SoundSlotDraft) => void;
  /** No link to a file somewhere else. */
  isFileOnly?: boolean;
}

/** A sound of the fan's own: a file, or a direct link to one. */
const OwnSoundPanel: React.FC<OwnSoundPanelProps> = ({
  onUse,
  isFileOnly = false,
}) => {
  const t = useTranslations('soundLibrary');
  const id = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { data: library } = useSoundLibraryQuery();
  const [isDropTarget, setIsDropTarget] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [link, setLink] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;

    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const onFile = (file: File | undefined) => {
    if (!file) return;

    const problem = soundFileProblem(file);

    if (problem) setFileError(t(`own.${problem}`, { size: SOUND_MAX_MB }));
    else onUse({ url: '', file });
  };

  const onUseLink = async () => {
    const url = link.trim();
    const site = pageLinkSite(url);

    if (!url || isChecking) return;

    if (site) {
      setLinkError(t('own.linkPage', { site }));
    } else if (!/^https:\/\/\S+$/i.test(url)) {
      setLinkError(t('own.linkHttps'));
    } else if (library?.blockedUrls.includes(url)) {
      setLinkError(t('own.blocked'));
    } else {
      setIsChecking(true);

      const { state } = await checkSound(url);

      // Closed meanwhile: nothing was chosen.
      if (!isMountedRef.current) return;

      setIsChecking(false);
      if (state === 'broken') setLinkError(t('own.linkFailed'));
      else onUse({ url });
    }
  };

  return (
    <div>
      <div
        onDragEnter={(event) => {
          event.preventDefault();
          setIsDropTarget(true);
        }}
        onDragOver={(event) => event.preventDefault()}
        onDragLeave={(event) => {
          const to = event.relatedTarget as Node | null;

          if (!to || !event.currentTarget.contains(to)) setIsDropTarget(false);
        }}
        onDrop={(event) => {
          event.preventDefault();
          setIsDropTarget(false);
          onFile(event.dataTransfer.files[0]);
        }}
        className={`grid justify-items-center gap-2.5 rounded-[14px] border-[1.5px] border-dashed px-5 py-[34px] text-center ${
          isDropTarget ? 'border-accent bg-white/[0.04]' : 'border-white/25'
        }`}
      >
        <Upload className="size-[18px]" aria-hidden="true" />
        <p className={SOUND_TITLE_CLASS}>{t('own.drop')}</p>
        <Button
          variant="surface"
          size="md"
          className="!h-[44px] 2cols:!h-[38px]"
          onClick={() => fileInputRef.current?.click()}
        >
          {t('own.choose')}
        </Button>
        <p className={SOUND_META_CLASS}>
          {t('own.formats', { size: SOUND_MAX_MB })}
        </p>
        <input
          ref={fileInputRef}
          type="file"
          accept={SOUND_FILE_ACCEPT}
          className="hidden"
          aria-label={t('own.choose')}
          onChange={(event) => {
            onFile(event.target.files?.[0]);
            // The same file can be picked again after an error.
            event.target.value = '';
          }}
        />
      </div>
      {fileError && <PanelError>{fileError}</PanelError>}
      {!isFileOnly && (
        <div className="mt-[22px]">
          <label htmlFor={id} className={SOUND_TITLE_CLASS}>
            {t('own.link')}
          </label>
          <div className="mt-2 flex gap-[9px]">
            <input
              id={id}
              type="url"
              inputMode="url"
              autoComplete="off"
              placeholder="https://…"
              value={link}
              aria-invalid={linkError ? true : undefined}
              aria-describedby={`${id}-note`}
              onChange={(event) => {
                setLink(event.target.value);
                setLinkError(null);
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') void onUseLink();
              }}
              className={`h-[44px] min-w-0 flex-1 rounded-xl border bg-black/25 px-[13px] text-[16px] font-semibold text-white outline-none placeholder:text-white/60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent ${
                linkError ? 'border-accent' : 'border-hair'
              }`}
            />
            <Button
              variant="surface"
              size="md"
              className="!h-[44px] min-w-[64px] flex-none"
              disabled={!link.trim()}
              isLoading={isChecking}
              onClick={() => void onUseLink()}
            >
              {t('use')}
            </Button>
          </div>
          {linkError ? (
            <PanelError id={`${id}-note`}>{linkError}</PanelError>
          ) : (
            <p id={`${id}-note`} className={`${SOUND_META_CLASS} mt-[9px]`}>
              {isChecking ? t('own.linkChecking') : t('own.linkHint')}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default OwnSoundPanel;
