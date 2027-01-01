'use client';
import { Check, Link2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';

import { MissingAssetError, publishDesign } from '../../cloud/publishDesign';
import { CountryParts, Design } from '../../model/design';
import { findElement } from '../../model/elements';
import CountryTrial from '../../page/CountryTrial';
import { useFillGroups } from '../../page/useFillGroups';
import { isUntitled } from '../../templates/autoNames';
import {
  DESIGN_KINDS,
  DesignKind,
  suggestKind,
} from '../../templates/designKind';
import { templateFieldCandidates } from '../../templates/fields';
import type { FormField } from '../../templates/formFields';
import { isStillOurs, kindOfCopy } from '../../templates/own/madeFrom';
import {
  elementsOf,
  partsFound,
  publishedForm,
  PublishSeed,
  publishSeed,
  withoutParts,
} from '../../templates/publishForm';
import { useEditorStore } from '../editorStore';
import { openedCopy, toStored } from '../shownAsStore';
import { IconButton } from '../ui/controls';

import { fetchDesignById, useInvalidateDesigns } from '@/api/designs';
import Button from '@/components/common/Button';
import { Checkbox } from '@/components/common/Checkbox';
import CustomSelect from '@/components/common/customSelect/CustomSelect';
import {
  FieldError,
  FieldHint,
  TextAreaField,
  TextField,
} from '@/components/common/Field';
import Modal from '@/components/common/Modal/Modal';
import { getCanonicalCountry } from '@/data/countries/entryOverrides';
import { toast } from '@/helpers/toast';
import type { CloudDesign } from '@/types/design';

import '@/graphics/page/designPage.css';

interface Props {
  open: boolean;
  designNodeRef: React.RefObject<HTMLDivElement | null>;
  onClose: () => void;
  onPublished: (record: CloudDesign) => void;
}

/** Mounted while it's open, so it always starts from the design as it is. */
const PublishDialog: React.FC<Props> = ({ open, ...props }) =>
  open ? <OpenDialog {...props} /> : null;

/** The countries of several flags, named for their buttons. */
const slotName = (design: Design, flag: string) => {
  const el = findElement(design.elements, flag)?.el;

  return el?.type === 'flag'
    ? getCanonicalCountry(el.countryCode)?.name ?? ''
    : '';
};

const PART_LABEL = {
  flag: 'flag',
  name: 'name',
  number: 'number',
  pair: 'artistAndSong',
  artist: 'artist',
  song: 'song',
  place: 'place',
  points: 'points',
} as const;

/**
 * "Publish design": what it's called and who sees it, what people can change,
 * and how it looks with another country, tried before anyone else does. The
 * choices are stored in the design (templates/publishForm.ts).
 */
const OpenDialog: React.FC<Omit<Props, 'open'>> = ({
  designNodeRef,
  onClose,
  onPublished,
}) => {
  const t = useTranslations('graphics.publish');
  const tp = useTranslations('graphics.page');
  const tf = useTranslations('graphics.fields');
  const tk = useTranslations('graphics.kinds');
  const tc = useTranslations('common');
  const id = useId();
  const design = useEditorStore((s) => s.design);
  const cloudId = useEditorStore((s) => s.cloudId);
  const setPublishedForm = useEditorStore((s) => s.setPublishedForm);
  const setCloudId = useEditorStore((s) => s.setCloudId);
  const invalidate = useInvalidateDesigns();
  const fill = useFillGroups();
  const nameRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(design.name);
  const [description, setDescription] = useState('');
  // Filled in but not changed: everyone has it, so only the fan needs this.
  const [isOurs] = useState(() => isStillOurs(design, openedCopy(design)));
  const [isPublic, setIsPublic] = useState(!isOurs);
  /** Null follows the suggestion; picking one sticks. */
  const [kind, setKind] = useState<DesignKind | null>(null);
  const [nameError, setNameError] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const suggested = useMemo(
    () => kindOfCopy(design) ?? suggestKind(design, name),
    [design, name],
  );

  // An update starts from what's published, or saving would drop it.
  const [record, setRecord] = useState<CloudDesign | null>(null);
  const [loading, setLoading] = useState<'yes' | 'no' | 'failed'>(
    cloudId ? 'yes' : 'no',
  );

  useEffect(() => {
    if (!cloudId) return undefined;
    let left = false;

    fetchDesignById(cloudId).then(
      (found) => {
        if (left) return;
        setRecord(found);
        setDescription(found.description ?? '');
        setIsPublic(found.isPublic);
        if (found.kind) setKind(found.kind);
        setLoading('no');
      },
      (err) => {
        if (left) return;
        // Unpublished elsewhere meanwhile: it's published afresh.
        setLoading(err?.response?.status === 404 ? 'no' : 'failed');
      },
    );

    return () => {
      left = true;
    };
    // As the dialog opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [seed, setSeed] = useState<PublishSeed>(() =>
    publishSeed(design, fill.own),
  );
  const [names, setNames] = useState<Record<string, string>>({});
  const { parts, countryOn, off, fields, on } = seed;
  const active = useMemo<CountryParts | null>(
    () => (parts && countryOn ? withoutParts(parts, off) : null),
    [parts, countryOn, off],
  );

  const candidates = useMemo(
    () =>
      new Map(
        templateFieldCandidates(design)
          .flatMap((g) => g.items)
          .map((c) => [c.path, c]),
      ),
    [design],
  );
  const own = useMemo(() => {
    const taken = new Set(parts && countryOn ? elementsOf(parts) : []);

    return fields.filter((f) => !taken.has(f.elementId ?? ''));
  }, [fields, parts, countryOn]);
  const photos = own.filter((f) => f.group === 'photo');

  /** What the field is called while its maker hasn't said. */
  const defaultName = (field: FormField): string => {
    if (field.name) return field.name;
    if (field.labelKey) return tf(field.labelKey);
    if (field.group === 'photo') {
      const n = photos.indexOf(field) + 1;

      return n > 1 ? tp('photoN', { n }) : tp('photo');
    }
    if (field.group === 'flag') return tp('flag');

    return (
      String(field.saved ?? '')
        .replace(/\s+/g, ' ')
        .trim() || tp('text')
    );
  };
  /** Only a name somebody typed is stored as one (autoNames.ts). */
  const labelOf = (field: FormField): string => {
    const typed = names[field.path]?.trim();

    if (typed && typed !== defaultName(field)) return typed;
    if (field.name) return field.name;

    return (
      candidates.get(field.path)?.elementLabel ??
      (field.labelKey ? tf(field.labelKey) : 'Text')
    );
  };

  const toggle = (set: ReadonlySet<string>, key: string) => {
    const next = new Set(set);

    if (!next.delete(key)) next.add(key);

    return next;
  };
  // What few people need (rows, size…) waits behind one press.
  const extra = own.filter(
    (f) => !candidates.get(f.path)?.defaultOn && !on.has(f.path),
  );
  const [keptOpen] = useState(() => new Set<string>());
  const main = own.filter((f) => {
    const isMain = !extra.includes(f) || keptOpen.has(f.path);

    // Unticking one doesn't make it jump away.
    if (isMain) keptOpen.add(f.path);

    return isMain;
  });

  // One that's public without a name already stays as it is.
  const needsName =
    isPublic &&
    isUntitled(name) &&
    !(record?.isPublic && record.name === name.trim());

  const publish = async () => {
    if (needsName || !name.trim()) {
      setNameError(true);
      nameRef.current?.focus();

      return;
    }
    setBusy(true);
    try {
      const form = publishedForm(seed, labelOf);
      const published = await publishDesign({
        design: toStored({ ...design, ...form }),
        name: name.trim(),
        description: description.trim(),
        isPublic,
        kind: kind ?? suggested,
        cloudId,
        remixedFrom: design.remixedFrom?.designId,
        node: designNodeRef.current,
        // Remember the record as soon as it exists so a failed upload does
        // not leave an orphan and a second attempt updates it instead.
        onCreated: setCloudId,
      });

      // Only a successful publish changes the draft's form.
      setPublishedForm(form);
      setCloudId(published._id);
      invalidate();
      toast.success(isPublic ? t('toast.published') : t('toast.private'));
      onPublished(published);
      onClose();
    } catch (err: any) {
      console.error('Publish failed', err);
      toast.error(
        err instanceof MissingAssetError
          ? t('toast.missingAsset')
          : err?.response?.data?.message || t('toast.failed'),
      );
    } finally {
      setBusy(false);
    }
  };

  const countryRow = parts && (
    <div className="gfx-pub-row">
      <Checkbox
        id={`${id}-country`}
        label={parts.kind === 'one' ? tp('country') : t('countries')}
        checked={countryOn}
        onChange={() => setSeed((s) => ({ ...s, countryOn: !s.countryOn }))}
      />
      {countryOn && parts.kind !== 'list' && (
        <div className="gfx-pub-parts">
          {(parts.kind === 'one'
            ? partsFound(parts).map((part) => ({
                key: part as string,
                label:
                  part === 'flag' && parts.picture
                    ? tp('heart')
                    : tp(PART_LABEL[part]),
              }))
            : parts.slots.map(({ flag }, i) => ({
                key: String(i),
                label: slotName(design, flag) || tp('countryN', { n: i + 1 }),
              }))
          ).map(({ key, label }) => (
            <button
              key={key}
              type="button"
              className={`gfx-pub-part${off.has(key) ? '' : ' is-on'}`}
              aria-pressed={!off.has(key)}
              onClick={() =>
                setSeed((s) => ({ ...s, off: toggle(s.off, key) }))
              }
            >
              {!off.has(key) && (
                <Check aria-hidden="true" className="size-3.5" />
              )}
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const fieldRow = (field: FormField) => {
    const isOn = on.has(field.path);
    const title = defaultName(field);

    return (
      <div key={field.path} className="gfx-pub-row">
        <Checkbox
          id={`${id}-${field.path}`}
          label={title}
          labelClassName="sr-only"
          checked={isOn}
          onChange={() =>
            setSeed((s) => ({ ...s, on: toggle(s.on, field.path) }))
          }
        />
        <input
          type="text"
          className="gfx-pub-name"
          value={names[field.path] ?? title}
          disabled={!isOn}
          maxLength={80}
          aria-label={t('fieldName', { name: title })}
          onChange={(e) =>
            setNames((n) => ({ ...n, [field.path]: e.target.value }))
          }
          onBlur={() => {
            // Emptied: back to its own name.
            if (names[field.path] !== undefined && !names[field.path].trim()) {
              setNames((n) =>
                Object.fromEntries(
                  Object.entries(n).filter(([path]) => path !== field.path),
                ),
              );
            }
          }}
        />
      </div>
    );
  };

  const setNameValue = useCallback((next: string) => {
    setName(next);
    setNameError(false);
  }, []);
  const ready = loading === 'no';

  return (
    <Modal
      isOpen
      openDelay={0}
      onClose={busy ? () => {} : onClose}
      fullScreenOnPhone
      ariaLabelledBy={`${id}-t`}
      containerClassName="!max-w-[980px] 2cols:flex 2cols:flex-col 2cols:max-h-[calc(100dvh-48px)]"
      contentClassName="text-white !p-0 2cols:flex-1 2cols:min-h-0 2cols:!h-auto 2cols:!max-h-none md:!max-h-none"
      overlayClassName="!z-[1010]"
      topContent={
        <div className="gfx-page-h">
          <div className="gfx-page-t">
            <h2 id={`${id}-t`}>{t('title')}</h2>
          </div>
          <IconButton label={t('close')} onClick={onClose}>
            <X className="size-[18px]" />
          </IconButton>
        </div>
      }
      bottomContent={
        <div className="gfx-page-foot is-end">
          <Button
            variant="quiet"
            size="xl"
            className="gfx-pub-cancel"
            disabled={busy}
            onClick={onClose}
          >
            {t('cancel')}
          </Button>
          <Button
            variant="cta"
            size="xl"
            className="gfx-pub-go justify-center"
            isLoading={busy}
            disabled={!ready}
            onClick={publish}
          >
            {cloudId ? t('update') : t('publish')}
          </Button>
        </div>
      }
    >
      <div className="gfx-pub gfx-gallery">
        <div className="gfx-pub-main">
          <div className="gfx-pub-f">
            <TextField
              ref={nameRef}
              label={t('name')}
              value={name}
              onValue={setNameValue}
              maxLength={100}
              autoComplete="off"
              error={nameError ? t('nameNeeded') : undefined}
            />
            <div className="gfx-pub-two">
              <CustomSelect
                label={t('type')}
                withIndicator={false}
                options={DESIGN_KINDS.map((k) => ({
                  value: k,
                  label: tk(k),
                }))}
                value={kind ?? suggested}
                onChange={(k) => setKind(k as DesignKind)}
              />
              <CustomSelect
                label={t('whoSees')}
                withIndicator={false}
                options={[
                  { value: 'public', label: t('public') },
                  { value: 'private', label: t('private') },
                ]}
                value={isPublic ? 'public' : 'private'}
                onChange={(v) => {
                  setIsPublic(v === 'public');
                  setNameError(false);
                }}
              />
            </div>
            {isOurs && !cloudId && (
              <p className="gfx-pub-ours">{t('stillOurs')}</p>
            )}
            <FieldHint>{isPublic ? t('typeHint') : t('privateHint')}</FieldHint>
            <TextAreaField
              label={t('description')}
              value={description}
              onValue={setDescription}
              rows={description.length > 60 ? 3 : 1}
              maxLength={500}
              placeholder={tc('optional')}
            />
            {loading === 'failed' && (
              <FieldError id={`${id}-load`}>{t('loadFailed')}</FieldError>
            )}
          </div>
          <section aria-labelledby={`${id}-change`}>
            <h3 id={`${id}-change`}>{t('canChange')}</h3>
            <FieldHint>{t('canChangeHint')}</FieldHint>
            <div className="gfx-pub-rows">
              {countryRow}
              {main.map(fieldRow)}
              {showMore && extra.filter((f) => !main.includes(f)).map(fieldRow)}
            </div>
            {!showMore && extra.some((f) => !main.includes(f)) && (
              <Button
                variant="quiet"
                size="sm"
                className="gfx-pub-more"
                onClick={() => setShowMore(true)}
              >
                {t('moreOptions')}
              </Button>
            )}
          </section>
          {design.remixedFrom && (
            <p className="gfx-page-dim">
              <Link2 className="mr-1 -mt-px inline-block size-[13px]" />
              {t('willShowRemix', { name: design.remixedFrom.name })}
            </p>
          )}
        </div>
        <div className="gfx-pub-side gfx-page-pane narrow-scrollbar">
          <CountryTrial design={design} parts={active} fill={fill} />
        </div>
      </div>
    </Modal>
  );
};

export default PublishDialog;
