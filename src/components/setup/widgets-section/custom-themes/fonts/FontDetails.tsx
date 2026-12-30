'use client';

import { ChevronLeft, MoreHorizontal, Plus, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useRef, useState } from 'react';

import {
  customSelection,
  fontSampleCountry,
  selectionFamilyCss,
} from './fontSelection';
import { useFontActions } from './useFontActions';
import { useFontText } from './useFontText';

import {
  FONT_ACCEPT_ATTR,
  FONT_WEIGHT_SLOTS,
  fontToSnapshot,
  useAddFontFileMutation,
  useRemoveFontFileMutation,
} from '@/api/fonts';
import AnchoredMenu, {
  type AnchoredMenuEntry,
} from '@/components/common/AnchoredMenu';
import Button from '@/components/common/Button';
import { parseAxiosError, toastAxiosError } from '@/helpers/parseAxiosError';
import { useConfirmation } from '@/hooks/useConfirmation';
import { useFontFilesValidation } from '@/hooks/useFontFilesValidation';
import { useIsOffline } from '@/state/connectivityStore';
import { useAuthStore } from '@/state/useAuthStore';
import { useCustomFontFaces } from '@/theme/useCustomFontFaces';
import type { Font, FontUploadResponse, FontWeightSlot } from '@/types/font';

/** Back to the list, above Edit font and Upload font. */
export const FontsBack: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const t = useTranslations('widgets.themes.fonts');

  return (
    <button
      type="button"
      onClick={onBack}
      className="dp-font-icon -ml-2 inline-flex h-10 items-center gap-1 self-start rounded-[10px] pl-1.5 pr-3 text-[14px] font-bold"
    >
      <ChevronLeft className="size-[18px]" aria-hidden />
      {t('title')}
    </button>
  );
};

interface ShareSwitchProps {
  isOn: boolean;
  onChange: (on: boolean) => void;
  disabled?: boolean;
}

export const ShareSwitch: React.FC<ShareSwitchProps> = ({
  isOn,
  onChange,
  disabled,
}) => {
  const t = useTranslations('widgets.themes.fonts');

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isOn}
      disabled={disabled}
      onClick={() => onChange(!isOn)}
      className="dp-font-switch"
    >
      <span className="min-w-0 flex-1">
        <b>{t('share')}</b>
        <small>{t('shareHint')}</small>
      </span>
      <i aria-hidden className="dp-font-knob" />
    </button>
  );
};

type UploadNotes = Pick<FontUploadResponse, 'warnings' | 'warningCodes'>;

interface FontDetailsProps {
  font: Font;
  /** Set right after an upload: what the server had to decide. */
  upload?: UploadNotes;
  onBack: () => void;
  onChanged: (font: Font) => void;
  onDeleted: (id: string) => void;
}

/**
 * One of your fonts: its name, its weights (each line drawn in its own, so
 * the table is the preview too), who can use it. Everything is saved as it's
 * changed; the window's footer says so.
 */
const FontDetails: React.FC<FontDetailsProps> = ({
  font,
  upload,
  onBack,
  onChanged,
  onDeleted,
}) => {
  const t = useTranslations('widgets.themes.fonts');
  const text = useFontText();
  const country = useAuthStore((s) => s.user?.country);
  const offline = useIsOffline();
  const { confirm } = useConfirmation();
  const { validate } = useFontFilesValidation();
  const addFile = useAddFontFileMutation();
  const removeFile = useRemoveFontFileMutation();
  const actions = useFontActions({ onChanged, onDeleted });

  // Null while the field holds the saved name.
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [notes, setNotes] = useState<UploadNotes | undefined>(upload);
  const [fileError, setFileError] = useState<string | null>(null);
  const [menu, setMenu] = useState<{
    anchor: HTMLElement;
    weight: FontWeightSlot;
  } | null>(null);
  const [addingTo, setAddingTo] = useState<FontWeightSlot | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const snapshot = fontToSnapshot(font);
  const fontFamily = selectionFamilyCss(customSelection(snapshot));

  useCustomFontFaces(snapshot);

  const isBusy = actions.isBusy || addFile.isPending || removeFile.isPending;
  const locked = isBusy || offline;
  const warnings = notes ? text.uploadWarnings(notes) : [];
  const sampleCountry = fontSampleCountry(country);
  const sample = (
    <>
      <span className="dp-font-sample-long">
        {t('sample', { country: sampleCountry })}
      </span>
      <span className="dp-font-sample-short">{sampleCountry} 12</span>
    </>
  );

  const saveName = () => {
    const name = nameDraft?.trim();

    if (name && name !== font.name) {
      void actions.update(font, { name }).then(() => setNameDraft(null));
    } else setNameDraft(null);
  };

  const setWeight = (from: FontWeightSlot, to: FontWeightSlot) => {
    setNotes(undefined);
    void actions.update(font, {
      weights: font.faces.map((face) => ({
        sha256: face.sha256,
        weight: face.weight === from ? to : face.weight,
      })),
    });
  };

  const removeWeight = (weight: FontWeightSlot) =>
    confirm({
      key: 'remove-font-weight',
      type: 'danger',
      title: t('weights.removeTitle', { weight: text.weightName(weight) }),
      description: t('weights.removeDescription'),
      confirmText: t('weights.remove'),
      onConfirm: async () => {
        try {
          onChanged(await removeFile.mutateAsync({ id: font._id, weight }));
        } catch (error) {
          toastAxiosError(error);
        }
      },
    });

  const addTo = async (file: File | undefined, weight: FontWeightSlot) => {
    if (!file) return;

    const { valid, errors } = validate([file], 1);

    setFileError(errors[0] ?? null);
    if (!valid.length) return;

    setAddingTo(weight);
    setProgress(0);
    try {
      const result = await addFile.mutateAsync({
        id: font._id,
        file: valid[0],
        onUploadProgress: ({ percent }) => setProgress(percent),
      });
      const added = result.font.faces.find(
        (face) => !font.faces.some((old) => old.sha256 === face.sha256),
      );

      // The server goes by what the file says it is; the button said where.
      if (added && added.weight !== weight) {
        await actions.update(result.font, {
          weights: result.font.faces.map((face) => ({
            sha256: face.sha256,
            weight: face.sha256 === added.sha256 ? weight : face.weight,
          })),
        });
      } else onChanged(result.font);
    } catch (error) {
      setFileError(parseAxiosError(error) || t('uploadFailed'));
    } finally {
      setAddingTo(null);
      setProgress(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const faceOf = (weight: FontWeightSlot) =>
    font.faces.find((face) => face.weight === weight);
  const standInFor = (weight: FontWeightSlot) =>
    font.faces.find(
      ({ weightRange: [from, to] }) => weight >= from && weight <= to,
    ) ?? font.faces[0];

  const menuItems = (): AnchoredMenuEntry[] =>
    menu
      ? [
          ...FONT_WEIGHT_SLOTS.filter((slot) => !faceOf(slot)).map((slot) => ({
            label: t('weights.setAs', { weight: text.weightName(slot) }),
            onClick: () => setWeight(menu.weight, slot),
          })),
          {
            label: t('weights.remove'),
            icon: <Trash2 className="size-4" aria-hidden />,
            variant: 'danger' as const,
            disabled: font.faces.length <= 1,
            onClick: () => removeWeight(menu.weight),
          },
        ]
      : [];

  return (
    <div className="dp-fonts flex flex-col pb-5">
      <FontsBack onBack={onBack} />

      <label
        htmlFor={`font-name-${font._id}`}
        className="pb-1.5 pt-2 text-[13px] font-bold text-white"
      >
        {t('fontName')}
      </label>
      <input
        id={`font-name-${font._id}`}
        type="text"
        maxLength={80}
        autoComplete="off"
        spellCheck={false}
        value={nameDraft ?? font.name}
        onChange={(e) => setNameDraft(e.target.value)}
        onBlur={saveName}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        disabled={offline}
        style={{ fontFamily, fontSynthesis: 'none' }}
        className="dp-font-name"
      />

      {warnings.length > 0 && (
        <div role="status" className="dp-font-warning">
          {warnings.map((warning) => (
            <p key={warning}>{warning}</p>
          ))}
          {!font.isVariable && <p>{t('uploadWarnings.fix')}</p>}
        </div>
      )}

      <h4 className="pb-1.5 pt-[18px] text-[13px] font-bold text-white">
        {t('weights.title')}
      </h4>
      <div className="dp-font-weights">
        {font.isVariable ? (
          <div className="dp-font-weight">
            <b>{t('weights.every')}</b>
            <span className="min-w-0">
              <span
                className="dp-font-sample"
                style={{ fontFamily, fontSynthesis: 'none' }}
              >
                {sample}
              </span>
              <small>{font.faces[0]?.sourceFilename}</small>
            </span>
          </div>
        ) : (
          FONT_WEIGHT_SLOTS.map((weight) => {
            const face = faceOf(weight);

            return (
              <div
                key={weight}
                className={`dp-font-weight ${face ? '' : 'is-missing'}`}
              >
                <b>{text.weightName(weight)}</b>
                <span className="min-w-0">
                  <span
                    className="dp-font-sample"
                    style={{
                      fontFamily,
                      fontWeight: weight,
                      fontSynthesis: 'none',
                    }}
                  >
                    {sample}
                  </span>
                  <small>
                    {face
                      ? face.sourceFilename ?? ''
                      : t('weights.noFile', {
                          weight: text.weightName(standInFor(weight).weight),
                        })}
                  </small>
                </span>
                {face ? (
                  <button
                    type="button"
                    aria-haspopup="menu"
                    aria-label={t('moreFor', { name: text.weightName(weight) })}
                    disabled={locked}
                    onClick={(e) =>
                      setMenu({ anchor: e.currentTarget, weight })
                    }
                    className="dp-font-icon grid size-9 flex-none place-items-center rounded-[10px]"
                  >
                    <MoreHorizontal className="size-[18px]" aria-hidden />
                  </button>
                ) : (
                  <Button
                    variant="surface"
                    size="sm"
                    className="mr-1"
                    disabled={locked}
                    Icon={<Plus className="size-4" aria-hidden />}
                    onClick={() => {
                      setAddingTo(weight);
                      fileInputRef.current?.click();
                    }}
                  >
                    {addingTo === weight && progress !== null
                      ? `${progress}%`
                      : t('weights.addFile')}
                  </Button>
                )}
              </div>
            );
          })
        )}
      </div>
      <input
        ref={fileInputRef}
        type="file"
        accept={FONT_ACCEPT_ATTR}
        className="hidden"
        onChange={(e) => void addTo(e.target.files?.[0], addingTo ?? 400)}
      />
      {fileError && (
        <p role="alert" className="dp-font-error">
          {fileError}
        </p>
      )}

      <ShareSwitch
        isOn={font.isPublic}
        onChange={(on) => actions.setShared(font, on)}
        disabled={locked}
      />

      <Button
        variant="surface"
        size="md"
        className="dp-act--quiet dp-act--danger -ml-3 mt-2.5 self-start"
        disabled={locked}
        Icon={<Trash2 className="size-[17px]" aria-hidden />}
        onClick={() => actions.remove(font)}
      >
        {t('deleteFont')}
      </Button>

      <AnchoredMenu
        open={!!menu}
        anchor={menu?.anchor ?? null}
        onClose={() => setMenu(null)}
        placement="bottom-end"
        ariaLabel={
          menu
            ? t('moreFor', { name: text.weightName(menu.weight) })
            : undefined
        }
        items={menuItems()}
      />
    </div>
  );
};

export default FontDetails;
