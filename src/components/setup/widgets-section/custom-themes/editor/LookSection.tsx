import { useTranslations } from 'next-intl';
import React, { useCallback, useMemo, useRef, useState } from 'react';

import BackgroundVideoField from '../BackgroundVideoField';
import { changeBase } from '../draft/model';
import { useThemeDraft, useThemeDraftStore } from '../draft/ThemeDraftProvider';
import InterfaceColorSliders, {
  type HsvaValue,
} from '../InterfaceColorSliders';
import PortraitBackgroundField from '../PortraitBackgroundField';

import DetailsFields from './DetailsFields';
import { useDraftEdits } from './useDraftEdits';

import { UndoIcon } from '@/assets/icons/UndoIcon';
import { UploadIcon } from '@/assets/icons/UploadIcon';
import Button from '@/components/common/Button';
import CustomSelect from '@/components/common/customSelect/CustomSelect';
import { Input } from '@/components/Input';
import {
  ASIA_THEME_OPTIONS,
  JESC_THEME_OPTIONS,
  THEME_OPTIONS,
} from '@/data/data';
import { toast } from '@/helpers/toast';
import { toFixedIfDecimalFloat } from '@/helpers/toFixedIfDecimal';
import { useImageUpload } from '@/hooks/useImageUpload';
import { checkPortraitBgLink } from '@/theme/portraitBackground';

const ALL_THEME_OPTIONS = [
  ...THEME_OPTIONS,
  ...JESC_THEME_OPTIONS,
  ...ASIA_THEME_OPTIONS,
];

interface LookSectionProps {
  nameError: string | null;
  /** The linked video couldn't play. */
  videoLinkFailed: boolean;
  videoUploadPercent: number | null;
}

const LookSection: React.FC<LookSectionProps> = ({
  nameError,
  videoLinkFailed,
  videoUploadPercent,
}) => {
  const t = useTranslations();
  const { fileUrls } = useThemeDraftStore();
  const { edit, setBackground } = useDraftEdits();
  const baseThemeYear = useThemeDraft((d) => d.baseThemeYear);
  const hue = useThemeDraft((d) => d.hue);
  const shadeValue = useThemeDraft((d) => d.shadeValue);
  const { image, portrait, video } = useThemeDraft((d) => d.backgrounds);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const imageUpload = useImageUpload({ maxSizeInMB: 1.5 });
  const { file: uploadedFile, url: backgroundImageUrl } = image;
  const { file: portraitFile, url: backgroundPortraitUrl } = portrait;
  const { file: videoFile, url: backgroundVideoUrl } = video;
  const displayBg = uploadedFile
    ? fileUrls.urlOf(uploadedFile)
    : backgroundImageUrl;
  const portraitPreviewSrc = portraitFile
    ? fileUrls.urlOf(portraitFile)
    : !checkPortraitBgLink(backgroundPortraitUrl)
    ? backgroundPortraitUrl.trim() || null
    : null;

  const pickImage = async (slot: 'image' | 'portrait', file: File | null) => {
    if (!file) return;

    const { isValid, error } = await imageUpload.validateAndSetFile(file);

    if (isValid) setBackground(slot, { file });
    else if (error) toast.error(error);
  };
  const handleFileChange = (file: File | null) => pickImage('image', file);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };
  const handleDragIn = (e: React.DragEvent) => {
    handleDrag(e);
    if (e.dataTransfer.items?.length > 0) setIsDragOver(true);
  };
  const handleDragOut = (e: React.DragEvent) => {
    handleDrag(e);
    setIsDragOver(false);
  };
  const handleDrop = (e: React.DragEvent) => {
    handleDrag(e);
    setIsDragOver(false);
    void handleFileChange(e.dataTransfer.files?.[0] ?? null);
  };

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

  return (
    <>
      <DetailsFields nameError={nameError} />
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
                  setBackground('image');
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
                onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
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
                setBackground(
                  'image',
                  { url: e.target.value },
                  { gesture: 'image' },
                );
              }}
              placeholder={t('common.pasteImageUrl')}
              disabled={!!uploadedFile}
            />
            <PortraitBackgroundField
              url={backgroundPortraitUrl}
              file={portraitFile}
              previewSrc={portraitPreviewSrc}
              mainSrc={displayBg || null}
              onPickFile={(file) => void pickImage('portrait', file)}
              onUrlChange={(url) =>
                setBackground('portrait', { url }, { gesture: 'portrait' })
              }
              onRemove={() => setBackground('portrait')}
            />
          </div>
        </div>

        <BackgroundVideoField
          url={backgroundVideoUrl}
          file={videoFile}
          linkFailed={videoLinkFailed}
          uploadPercent={videoUploadPercent}
          onPickFile={(file, firstFrame) => {
            setBackground('video', { file });
            void handleFileChange(firstFrame);
          }}
          onUrlChange={(url) =>
            setBackground('video', { url }, { gesture: 'video' })
          }
          onRemove={() => setBackground('video')}
        />
      </div>
    </>
  );
};

export default LookSection;
