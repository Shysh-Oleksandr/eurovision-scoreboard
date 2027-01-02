'use client';
import { Download, Share2, Square } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React from 'react';

import type { AllRow, MakeAll } from './useMakeAll';
import type { SaveAll } from './useSaveAll';

import Button from '@/components/common/Button';

interface Props {
  all: MakeAll;
  saving: SaveAll;
}

/** The page's buttons while the list or the pictures are open. */
const AllFoot: React.FC<Props> = ({ all, saving }) => {
  const t = useTranslations('graphics.all');
  const tc = useTranslations('common');
  const rows = all.rows.filter((row) => row.isOn);
  const codesOf = (...status: AllRow['status'][]) =>
    rows.filter((r) => status.includes(r.status)).map((r) => r.entry.code);
  const ready = rows.filter((r) => r.status === 'ready');
  const missing = codesOf('none');
  const old = codesOf('old');
  const todo = codesOf('none', 'old');

  const isOneByOne = saving.isBusy && saving.count !== null;

  if (all.status !== 'idle' || isOneByOne) {
    return (
      <Button
        variant="surface"
        size="xl"
        className="flex-1 justify-center"
        disabled={all.status === 'stopping'}
        Icon={<Square className="size-4" />}
        onClick={isOneByOne ? saving.stop : all.stop}
      >
        {t('stop')}
      </Button>
    );
  }
  const make = (label: string, codes: readonly string[]) => (
    <Button
      variant="cta"
      size="xl"
      className="flex-1 justify-center gfx-all-go"
      disabled={!codes.length}
      onClick={() => all.make(codes)}
    >
      {label}
    </Button>
  );
  const failed = codesOf('failed');
  const next =
    failed.length > 0 && failed.length === rows.length
      ? make(t('tryAgain'), failed)
      : !ready.length && !old.length
      ? make(t('make', { count: missing.length }), missing)
      : missing.length
      ? make(t('makeOther', { count: todo.length }), todo)
      : old.length
      ? make(t('makeAgain', { count: old.length }), old)
      : null;

  if (all.view === 'list') {
    return (
      next ?? (
        <Button
          variant="surface"
          size="xl"
          className="flex-1 justify-center"
          onClick={all.toPictures}
        >
          {t('backToPictures', { count: ready.length })}
        </Button>
      )
    );
  }

  const { end, way } = saving;
  const isDone = end && end.kind !== 'partly' && end.kind !== 'failed';

  if (isDone && !next) {
    return (
      <Button
        variant="cta"
        size="xl"
        className="flex-1 justify-center"
        onClick={() => {
          saving.forgetEnd();
          all.toForm();
        }}
      >
        {tc('done')}
      </Button>
    );
  }
  // The gallery would have them twice.
  const unsaved = ready.filter((row) => !saving.isSaved(row));
  const isRest =
    way === 'gallery' && unsaved.length > 0 && unsaved.length < ready.length;
  const toSave = isRest ? unsaved : ready;
  const isDownload = way === 'zip' || way === 'downloads';
  const label = isRest
    ? t('saveOther', { count: toSave.length })
    : toSave.length === rows.length
    ? t(isDownload ? 'downloadAll' : 'saveAll', { count: toSave.length })
    : t(isDownload ? 'download' : 'save', { count: toSave.length });

  return (
    <>
      {way === 'gallery' && !next && ready.length > 0 && (
        <Button
          variant="surface"
          size="xl"
          title={t('shareAll')}
          Icon={<Share2 className="size-[18px]" />}
          disabled={saving.isBusy}
          onClick={() => saving.share(ready)}
        />
      )}
      {ready.length > 0 && (
        <Button
          variant={next ? 'surface' : 'cta'}
          size="xl"
          className="flex-1 justify-center"
          isLoading={saving.isBusy}
          Icon={next ? undefined : <Download className="size-[18px]" />}
          onClick={() => saving.save(toSave)}
        >
          {label}
        </Button>
      )}
      {next}
    </>
  );
};

export default AllFoot;
