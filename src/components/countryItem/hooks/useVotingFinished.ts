import { useCallback, useEffect, useRef, useState } from 'react';

import { ANIMATION_DURATION } from '../../../data/data';

const useVotingFinished = (
  isVotingFinished: boolean,
  isVotingOver: boolean,
  /** How long the points box stays after the points (read as they land). */
  holdMs = ANIMATION_DURATION,
) => {
  const timerId = useRef<NodeJS.Timeout | null>(null);
  const [isFinished, setIsFinished] = useState(isVotingOver);

  const holdMsRef = useRef(holdMs);

  holdMsRef.current = holdMs;

  const clearTimer = useCallback(() => {
    if (timerId.current) {
      clearTimeout(timerId.current);
      timerId.current = null;
    }
  }, []);

  useEffect(() => {
    if (isVotingFinished && !timerId.current) {
      timerId.current = setTimeout(() => {
        setIsFinished(true);
      }, holdMsRef.current);
    }

    if (!isVotingFinished) {
      clearTimer();
      setIsFinished(false);
    }

    return clearTimer;
  }, [isVotingFinished, clearTimer]);

  return isFinished;
};

export default useVotingFinished;
