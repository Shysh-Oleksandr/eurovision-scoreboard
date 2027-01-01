import { Play } from 'lucide-react';
import { useTranslations } from 'next-intl';
import React, { useMemo, useState } from 'react';

import ColorEditor from '../colors/ColorEditor';
import { douzeColors } from '../colors/themeColors';
import { useThemeDraft } from '../draft/ThemeDraftProvider';
import EditorToggle from '../editor/EditorToggle';
import { SectionLook, usePreviewLook } from '../editor/PreviewLook';
import { useRowLook } from '../editor/RowPicture';
import SectionGroup from '../editor/SectionGroup';
import { useDraftEdits } from '../editor/useDraftEdits';
import { useSwappedScroll } from '../editor/useSwappedScroll';
import { previewFontStyle } from '../preview/PreviewScene';

import DouzeOptionsPanel from './DouzeOptionsPanel';
import DouzeTiles from './DouzeTiles';
import IntroPicture from './IntroPicture';
import MovePicture from './MovePicture';
import { useDouzeColorName } from './useDouzeColorName';

import Button from '@/components/common/Button';
import ChoiceTiles from '@/components/common/ChoiceTiles';
import { getThemeForYear } from '@/theme/themes';
import type { BoardAnimationMode } from '@/theme/types';
import { VOTE_INTRO_LOOKS } from '@/voteIntro/looks';
import { PreviewButton } from '@/voteIntro/PreviewButton';

const MOVES: readonly BoardAnimationMode[] = ['flip', 'teleport'];

/** A slider or a colour being dragged plays once it rests. */
const SETTLE_MS = 350;
/** Any value but a 12: the row moves without its animation. */
const PLAIN_POINTS = 10;

interface AnimationsSectionProps {
  isPhone: boolean;
  /** Gives points on the preview. */
  onPlay: (points: number, delayMs?: number) => void;
}

/** How a row moves up, and the intro before each vote. */
const MovesAndIntro: React.FC<Pick<AnimationsSectionProps, 'onPlay'>> = ({
  onPlay,
}) => {
  const t = useTranslations();
  const { setOption } = useDraftEdits();
  const look = usePreviewLook();
  const rowLook = useRowLook(look);
  const voteIntroLook = useThemeDraft((d) => d.options.voteIntroLook);
  const { boardAnimationMode, usePointsCountUpAnimation, fonts } = look;
  const { backgroundImage: ownImage } = look;
  const background = useMemo(() => {
    const base = getThemeForYear(look.baseThemeYear);

    return {
      color: base.colors.appBgColor,
      image: ownImage || base.backgroundImage,
    };
  }, [look.baseThemeYear, ownImage]);
  const fontStyle = useMemo(() => previewFontStyle(fonts), [fonts]);

  return (
    <>
      <SectionGroup title={t('widgets.themes.editor.animations.moves')}>
        <ChoiceTiles
          ariaLabel={t('widgets.themes.editor.animations.moves')}
          columns={[2, 2]}
          value={boardAnimationMode}
          repeats
          onChange={(value) => {
            setOption('boardAnimationMode', value);
            onPlay(PLAIN_POINTS);
          }}
          choices={MOVES.map((value) => ({
            value,
            label: t(`widgets.themes.editor.animations.${value}`),
            picture: <MovePicture look={rowLook} mode={value} />,
          }))}
        />
        <div className="dp-te-toggles mt-2.5">
          <EditorToggle
            label={t('widgets.themes.editor.animations.countUp')}
            pressed={usePointsCountUpAnimation}
            onChange={(isOn) => {
              setOption('usePointsCountUpAnimation', isOn);
              onPlay(PLAIN_POINTS);
            }}
          />
        </div>
      </SectionGroup>
      <SectionGroup
        title={t('simulation.voteIntro.title')}
        end={
          <PreviewButton
            look={voteIntroLook}
            uppercase={look.uppercaseEntryName}
            background={background}
            dataTheme="custom-preview"
            style={fontStyle}
          />
        }
      >
        <ChoiceTiles
          ariaLabel={t('simulation.voteIntro.title')}
          columns={[2, 3]}
          value={voteIntroLook}
          onChange={(value) => setOption('voteIntroLook', value)}
          choices={VOTE_INTRO_LOOKS.map((value) => ({
            value,
            label: t(`simulation.voteIntro.looks.${value}`),
            picture: (
              <IntroPicture look={look} intro={value} background={background} />
            ),
          }))}
        />
      </SectionGroup>
    </>
  );
};

/** What moves: the 12 points, the rows and the intro before each vote. */
const AnimationsSection: React.FC<AnimationsSectionProps> = ({
  isPhone,
  onPlay,
}) => {
  const t = useTranslations('widgets.themes.editor');
  const nameOf = useDouzeColorName();
  const { setOption } = useDraftEdits();
  const options = useThemeDraft((d) => d.options);
  const douzeOptions = useThemeDraft((d) => d.douzeOptions);
  const mode = options.douzePointsAnimationMode;
  const [colorRef, setColorRef] = useState<string | null>(null);
  // Undo can take away the colour that's open (another colour source).
  const color = colorRef
    ? douzeColors({ options, douzeOptions }).find(({ ref }) => ref === colorRef)
    : undefined;
  const { ref, keep } = useSwappedScroll(!!color);
  const replay = () => onPlay(12, SETTLE_MS);

  return (
    <div ref={ref}>
      {color && (
        <ColorEditor
          refs={[color.ref]}
          title={nameOf(color)}
          subtitle={t(`animations.names.${mode}`)}
          backLabel={t('sections.animations')}
          onBack={() => setColorRef(null)}
          isPhone={isPhone}
          onChanged={replay}
        />
      )}
      {/* Kept as it is under the picker: the stills are drawn once. */}
      <div hidden={!!color}>
        <SectionLook isOpen={!color}>
          <SectionGroup
            title={t('animations.title')}
            end={
              <Button
                variant="surface"
                size="md"
                className="shrink-0"
                Icon={<Play size={15} fill="currentColor" />}
                onClick={() => onPlay(12)}
              >
                {t('animations.play')}
              </Button>
            }
          >
            <DouzeTiles
              onPick={(next) => {
                setOption('douzePointsAnimationMode', next);
                onPlay(12);
              }}
            />
            <DouzeOptionsPanel
              key={mode}
              onColor={(next) => {
                keep();
                setColorRef(next.ref);
              }}
              onChanged={replay}
            />
          </SectionGroup>
          <MovesAndIntro onPlay={onPlay} />
        </SectionLook>
      </div>
    </div>
  );
};

export default AnimationsSection;
