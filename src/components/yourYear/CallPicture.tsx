'use client';
import React, { useState } from 'react';

import { useReducedMotion } from './useReducedMotion';

import { getFlagPath, handleFlagError } from '@/helpers/getFlagPath';
import type { Call, CallFlag } from '@/yourYear/calls';

const Flag: React.FC<{ flag: CallFlag; style?: React.CSSProperties }> = ({
  flag,
  style,
}) => (
  <img
    src={getFlagPath(flag.code)}
    onError={(e) => handleFlagError(e.currentTarget, flag.code)}
    alt={flag.name}
    className="absolute h-full w-full object-cover"
    style={style ?? { inset: 0 }}
  />
);

const PictureBody: React.FC<{ call: Call }> = ({ call }) => {
  const { picture } = call;

  switch (picture.kind) {
    case 'flag':
      return <Flag flag={picture} />;
    case 'pair':
      // Two whole flags on the window's ground, each at its own shape.
      return (
        <span className="dp-yy-pair">
          {[picture.first, picture.second].map((side) => (
            <img
              key={side.code}
              src={getFlagPath(side.code)}
              onError={(e) => handleFlagError(e.currentTarget, side.code)}
              alt={side.name}
            />
          ))}
        </span>
      );
    case 'image':
      return (
        <img
          src={picture.src}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
      );
    case 'douze':
      // The board's 12 on the stage: the active theme's own picture.
      return (
        <>
          {picture.src && (
            <img
              src={picture.src}
              alt=""
              className="absolute inset-0 h-full w-full object-cover"
            />
          )}
          <span className={`dp-yy-points-wrap ${picture.src ? 'is-over' : ''}`}>
            <span className="dp-yy-points bg-countryItem-juryLastPointsBg text-countryItem-juryLastPointsText dp-scoreboard-font">
              12
            </span>
          </span>
        </>
      );
    case 'versus':
      // Two points boxes, each named: jury against televote.
      return (
        <span className="dp-yy-points-wrap dp-yy-versus">
          {picture.sides.map((side) => (
            <span key={side.label} className="dp-yy-side">
              <span className="dp-yy-points bg-countryItem-juryLastPointsBg text-countryItem-juryLastPointsText dp-scoreboard-font">
                {side.value}
              </span>
              <span className="dp-yy-side-label">{side.label}</span>
            </span>
          ))}
        </span>
      );
    case 'points':
    default:
      // The board's points box, at the size of a broadcast graphic.
      return (
        <span className="dp-yy-points-wrap">
          <span className="dp-yy-points bg-countryItem-juryLastPointsBg text-countryItem-juryLastPointsText dp-scoreboard-font">
            {picture.value}
          </span>
        </span>
      );
  }
};

/**
 * The call's picture filling the window. A new call fades in over the last
 * one (the voter flag's 320ms crossfade, `dp-sim-window-img`), which stays
 * underneath until it has, so the window never flashes empty. `still` skips
 * the crossfade (the Show all list).
 */
const CallPicture: React.FC<{ call: Call; still?: boolean }> = ({
  call,
  still = false,
}) => {
  const [layers, setLayers] = useState<Call[]>([call]);
  const top = layers[layers.length - 1];
  const reducedMotion = useReducedMotion();

  // Derived state: queue the incoming call above the current one.
  if (!still && !reducedMotion && top.id !== call.id) {
    setLayers((prev) => [...prev.slice(-1), call]);
  }

  // Without motion there is no crossfade to wait for: show the call alone,
  // or the old picture would stay underneath for good.
  if (still || reducedMotion) {
    return (
      <div className="absolute inset-0">
        <PictureBody call={call} />
      </div>
    );
  }

  return (
    <>
      {layers.map((layer, index) => {
        const isIncoming = layers.length > 1 && index === layers.length - 1;

        return (
          <div
            key={layer.id}
            className={`absolute inset-0 ${
              isIncoming ? 'dp-sim-window-img' : ''
            }`}
            onAnimationEnd={isIncoming ? () => setLayers([layer]) : undefined}
          >
            <PictureBody call={layer} />
          </div>
        );
      })}
    </>
  );
};

export default CallPicture;
