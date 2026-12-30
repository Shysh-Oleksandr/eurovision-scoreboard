import { useTranslations } from 'next-intl';
import React, { useState } from 'react';

import Button from '@/components/common/Button';
import {
  SOUND_LIST_CLASS,
  SOUND_META_CLASS,
  SoundSetRow,
} from '@/soundLibrary/rows';
import type { ListedSet } from '@/soundLibrary/sets';
import { useSoundTexts } from '@/soundLibrary/useSoundTexts';

/** Before "All sets": the theme's own year and the two newest. */
const SHOWN_AT_FIRST = 3;

interface SoundSetsProps {
  /** The theme's year first. */
  sets: ListedSet[];
  hasSounds: boolean;
  /** Where the theme's sounds come from. */
  used: { title: string; changed: number } | null;
  /** In place of the sets while there are none to show. */
  notice?: React.ReactNode;
  onUse: (item: ListedSet) => void;
  onPlayError: () => void;
}

/** The sets on top of the Sound tab: one gives the whole show its sounds. */
const SoundSets: React.FC<SoundSetsProps> = ({
  sets,
  hasSounds,
  used,
  notice,
  onUse,
  onPlayError,
}) => {
  const t = useTranslations('soundLibrary');
  const tCommon = useTranslations('common');
  const { momentName } = useSoundTexts();
  const [showsAll, setShowsAll] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const isListOpen = !hasSounds || showsAll;

  return (
    <section>
      <div className="mb-2 flex items-center gap-2.5">
        <div className="min-w-0 flex-1">
          <h3 className="text-[15px] font-extrabold leading-tight">
            {t('sets.title')}
          </h3>
          <p className={SOUND_META_CLASS}>
            {!hasSounds
              ? t('sets.hint')
              : used
              ? t('sets.used', { set: used.title, count: used.changed })
              : t('sets.replaces')}
          </p>
        </div>
        {hasSounds && (
          <Button
            variant="surface"
            size="md"
            className="!h-[44px] flex-none 2cols:!h-[38px]"
            onClick={() => setShowsAll(!showsAll)}
          >
            {showsAll ? tCommon('close') : t('sets.change')}
          </Button>
        )}
      </div>
      {isListOpen &&
        (notice ?? (
          <>
            <div className={SOUND_LIST_CLASS}>
              {(showsAll ? sets : sets.slice(0, SHOWN_AT_FIRST)).map((item) => (
                <SoundSetRow
                  key={item.set._id}
                  item={item}
                  meta={t('sets.count', { count: item.sounds.length })}
                  open={openId === item.set._id}
                  onToggle={() =>
                    setOpenId(openId === item.set._id ? null : item.set._id)
                  }
                  toggleLabel={t('sets.sounds', { set: item.title })}
                  playLabel={t('play', { name: item.title })}
                  momentName={momentName}
                  momentPlayLabel={(moment) =>
                    t('play', { name: `${momentName(moment)}, ${item.title}` })
                  }
                  onError={onPlayError}
                >
                  <Button
                    variant="surface"
                    size="md"
                    className="z-[1] !h-[44px] flex-none 2cols:!h-[38px]"
                    aria-label={t('sets.use', { set: item.title })}
                    onClick={() => {
                      setShowsAll(false);
                      setOpenId(null);
                      onUse(item);
                    }}
                  >
                    {t('use')}
                  </Button>
                </SoundSetRow>
              ))}
            </div>
            {!showsAll && sets.length > SHOWN_AT_FIRST && (
              <Button
                variant="surface"
                size="md"
                className="dp-act--quiet -ml-1 mt-1.5 !h-[44px] 2cols:!h-[38px]"
                onClick={() => setShowsAll(true)}
              >
                {t('sets.all', { count: sets.length })}
              </Button>
            )}
          </>
        ))}
    </section>
  );
};

export default SoundSets;
