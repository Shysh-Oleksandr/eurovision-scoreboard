'use client';
import {
  ChevronLeft,
  Download,
  PencilLine,
  RotateCcw,
  Share2,
  TriangleAlert,
} from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo } from 'react';

import { toBoardCountry } from '../CountryButton';

import { labelOf } from './pictureNames';
import type { AllRow, MakeAll } from './useMakeAll';
import type { SaveAll } from './useSaveAll';

import Button from '@/components/common/Button';
import { getFlagPath } from '@/helpers/getFlagPath';
import { useTouchDevice } from '@/hooks/useTouchDevice';
import { IS_NATIVE_APP } from '@/native/platform';
import { sharesOneFlag } from '@/sharedFlag/sharesOneFlag';

/** What a tile's shape is: wide pictures take more room each. */
const shapeOf = ({ width, height }: { width: number; height: number }) =>
  width / height > 1.2 ? 'wide' : 'portrait';

const Tile: React.FC<{
  row: AllRow;
  hasFlag: boolean;
  isCurrent: boolean;
  /** Width over height. */
  ratio: number;
  onPress?: () => void;
}> = ({
  row: { entry, name, status, picture },
  hasFlag,
  isCurrent,
  ratio,
  onPress,
}) => {
  const t = useTranslations('graphics.all');

  return (
    <li>
      <button
        type="button"
        className={`gfx-all-tile${status === 'old' ? ' is-old' : ''}`}
        aria-current={isCurrent || undefined}
        disabled={!onPress}
        onClick={onPress}
      >
        <span className="gfx-all-pic" style={{ aspectRatio: ratio }}>
          {status === 'failed' ? (
            <span className="gfx-all-again">
              <TriangleAlert className="size-[18px]" aria-hidden="true" />
              {t('tryAgain')}
            </span>
          ) : picture ? (
            <img className="is-picture" src={picture.thumb} alt="" />
          ) : (
            hasFlag && (
              <img
                className="is-flag"
                src={getFlagPath(toBoardCountry(entry))}
                alt=""
                width={36}
                height={25}
                onError={(e) => {
                  e.currentTarget.src = getFlagPath('ww');
                }}
              />
            )
          )}
          {status === 'old' && (
            <span className="gfx-all-again">
              <RotateCcw className="size-[18px]" aria-hidden="true" />
              {t('changed')}
            </span>
          )}
        </span>
        <span className="gfx-all-name">
          {name.number && <span>{name.number} </span>}
          {name.name}
        </span>
      </button>
    </li>
  );
};

interface Props {
  all: MakeAll;
  isWide: boolean;
  /** The design's size, for the tiles' shape. */
  canvas: { width: number; height: number };
  onSaveOne: (row: AllRow) => void;
  onShareOne: (row: AllRow) => void;
  saving: SaveAll;
}

/** The pictures under the one that's shown large, in the list's order. */
const AllPictures: React.FC<Props> = ({
  all,
  isWide,
  canvas,
  onSaveOne,
  onShareOne,
  saving,
}) => {
  const t = useTranslations('graphics.all');
  const te = useTranslations('graphics.export');
  const isTouch = useTouchDevice();
  const isBusy = all.status !== 'idle';
  const rows = all.rows.filter((row) => row.isOn);
  const count = (status: AllRow['status']) =>
    rows.filter((row) => row.status === status).length;
  const ready = count('ready');
  const old = count('old');
  const failed = rows.filter((row) => row.status === 'failed');
  const current = all.rows.find((row) => row.entry.code === all.shown);
  const hasFlags = useMemo(
    () => !sharesOneFlag(all.rows.map(({ entry }) => toBoardCountry(entry))),
    [all.rows],
  );
  const isPart = ready + old < rows.length;
  const { end, count: savedCount } = saving;
  const making = isBusy
    ? t('progress', { made: ready, all: rows.length })
    : isPart
    ? t('madeOf', { made: ready, all: rows.length })
    : old
    ? t('picturesChanged', { count: rows.length, changed: old })
    : t('pictures', { count: rows.length });
  const savedNow = rows.filter(saving.isSaved).length;
  const savedTitle = () => {
    if (savedCount !== null) {
      return t('saving', { count: savedCount, all: saving.total });
    }
    switch (end?.kind) {
      case undefined:
      case 'failed':
        return null;
      case 'partly':
        return t('savedOf', { count: savedNow, all: ready });
      case 'shared':
        return end.toPhotos
          ? t('saved', { count: savedNow })
          : t('shared', { count: savedNow });
      default:
        return t('saved', { count: savedNow });
    }
  };
  const savedWhere = () => {
    switch (end?.kind) {
      case 'zip':
        return isTouch ? t('zipOnPhone', { file: end.fileName }) : end.fileName;
      case 'gallery':
        return t('inGallery');
      case 'shared':
        return end.toPhotos ? t('inPhotos') : null;
      default:
        return null;
    }
  };
  const where = savedWhere();
  const bar =
    savedCount !== null
      ? savedCount / saving.total
      : isBusy || isPart
      ? ready / rows.length
      : null;
  const again = () => all.make(failed.map((row) => row.entry.code));

  return (
    <>
      {current && !isBusy && savedCount === null && (
        <div className="gfx-all-strip">
          {!isWide && (
            <Button
              variant="quiet"
              size="md"
              className="gfx-all-back"
              title={t('backToList')}
              Icon={<ChevronLeft className="size-[20px]" />}
              onClick={all.toList}
            />
          )}
          <b>{labelOf(current.name)}</b>
          <Button
            variant="surface"
            size="md"
            Icon={<PencilLine className="size-4" />}
            onClick={() => all.edit(current.entry.code)}
          >
            {t('change')}
          </Button>
          {current.status === 'ready' && (
            <>
              {(isTouch || IS_NATIVE_APP) && (
                <Button
                  variant="surface"
                  size="md"
                  title={te('share')}
                  Icon={<Share2 className="size-4" />}
                  onClick={() => onShareOne(current)}
                />
              )}
              <Button
                variant="surface"
                size="md"
                title={t('saveOne')}
                Icon={<Download className="size-4" />}
                onClick={() => onSaveOne(current)}
              />
            </>
          )}
        </div>
      )}
      <div className="gfx-all-run">
        <h3>{(!isBusy && savedTitle()) || making}</h3>
        {bar !== null && (
          <div className="gfx-all-bar" aria-hidden="true">
            <i style={{ width: `${bar * 100}%` }} />
          </div>
        )}
        {isBusy && (
          <p className="gfx-all-say">
            {t(IS_NATIVE_APP ? 'pausesApp' : 'pausesTab')}
          </p>
        )}
        {!isBusy && where && <p className="gfx-all-say">{where}</p>}
        {(end?.kind === 'partly' || end?.kind === 'failed') && (
          <div className="gfx-all-note" role="alert">
            <span>
              {end.kind === 'failed'
                ? t('notSaved')
                : t(end.isFull ? 'phoneFull' : 'restNotSaved', {
                    count: ready - savedNow,
                  })}
            </span>
          </div>
        )}
        {!isBusy && savedCount === null && failed.length > 0 && (
          <div className="gfx-all-note">
            <span>
              {failed.length === 1
                ? t(`failed.${failed[0].reason ?? 'other'}`, {
                    name: failed[0].name.name,
                  })
                : t(
                    failed.every((row) => row.reason === 'flag')
                      ? 'failed.flags'
                      : 'failed.many',
                    { count: failed.length },
                  )}
            </span>
            <Button variant="surface" size="md" onClick={again}>
              {t('tryAgain')}
            </Button>
          </div>
        )}
      </div>
      <ul className="gfx-all-grid" data-shape={shapeOf(canvas)}>
        {rows.map((row) => (
          <Tile
            key={row.entry.code}
            row={row}
            hasFlag={hasFlags}
            ratio={canvas.width / canvas.height}
            isCurrent={!isBusy && row.entry.code === all.shown && !!row.picture}
            onPress={
              isBusy
                ? undefined
                : row.status === 'failed'
                ? again
                : row.picture
                ? () => all.show(row.entry.code)
                : undefined
            }
          />
        ))}
      </ul>
    </>
  );
};

export default AllPictures;
