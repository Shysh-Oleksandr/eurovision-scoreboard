'use client';
import { Pause } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React from 'react';

import BottomSheet from '../BottomSheet';
import { PresentationOptions } from '../controls';
import {
  QualifierChoiceInSheet,
  QualifierChoicePeek,
  useChoiceInPeek,
} from '../QualifierChoiceControls';
import { PresentButton } from '../VotingSheet';

import {
  ScaleFinishButton,
  ScaleLine,
  ScalePointsStrip,
  ScaleRandomGroup,
  ScaleRandomQuickButton,
  ScaleRefusal,
  ScaleShortHint,
  useScaleProgress,
} from './ScaleParts';
import { useScaleReveal } from './ScaleRevealContext';

import Button from '@/components/common/Button';
import { useGeneralStore } from '@/state/generalStore';

/**
 * Phones, the scale countdown: the column folded into the bottom sheet. The
 * peek keeps the value (or the spokesperson), Random and the points strip;
 * pulled up, both random scopes and Present. No board columns to choose: the
 * bars fit themselves.
 */
const ScaleSheet = ({
  isPresenting,
  onPeekHeight,
}: {
  isPresenting: boolean;
  onPeekHeight: (height: number) => void;
}) => {
  const t = useTranslations('simulation');
  const { isAwaitingFinish } = useScaleReveal();
  const progress = useScaleProgress();
  const presentationModeEnabled = useGeneralStore(
    (state) => state.settings.presentationModeEnabled,
  );
  const setPresentationSettings = useGeneralStore(
    (state) => state.setPresentationSettings,
  );

  const choiceInPeek = useChoiceInPeek(isPresenting);

  let trailing: React.ReactNode = null;

  if (isPresenting) {
    trailing = (
      <Button
        variant="cta"
        size="lg"
        title={t('presentation.pause')}
        aria-label={t('presentation.pause')}
        Icon={<Pause className="size-5" fill="currentColor" />}
        onClick={() => setPresentationSettings({ isPresenting: false })}
        shortcut="present"
      />
    );
  } else if (!isAwaitingFinish) trailing = <ScaleRandomQuickButton />;

  const peek = (
    <div className="flex flex-col gap-3">
      <ScaleLine trailing={trailing} />
      {choiceInPeek ? (
        <QualifierChoicePeek
          onPresent={
            presentationModeEnabled
              ? () => setPresentationSettings({ isPresenting: true })
              : undefined
          }
        />
      ) : (
        !isPresenting && !isAwaitingFinish && <ScaleShortHint />
      )}
      {isAwaitingFinish && !isPresenting ? (
        <ScaleFinishButton className="w-full" />
      ) : (
        <ScalePointsStrip />
      )}
      <ScaleRefusal />
    </div>
  );

  let body: ((close: () => void) => React.ReactNode) | undefined;

  if (isPresenting) {
    body = () => (
      <div className="flex flex-col gap-3">
        <span className="text-[12.5px] font-bold text-white/75">
          {t('view.presentation')}
        </span>
        <PresentationOptions />
      </div>
    );
  } else if (!isAwaitingFinish) {
    body = (close) => (
      <>
        <ScaleRandomGroup onRun={close} />
        <QualifierChoiceInSheet hidden={choiceInPeek} onPress={close} />
        {presentationModeEnabled && (
          <>
            <div className="h-px bg-hair" />
            <PresentButton onPresent={close} />
          </>
        )}
      </>
    );
  }

  return (
    <BottomSheet
      peek={peek}
      body={body}
      progress={progress}
      resetKey={`${isAwaitingFinish}|${isPresenting}`}
      onPeekHeight={onPeekHeight}
    />
  );
};

export default ScaleSheet;
