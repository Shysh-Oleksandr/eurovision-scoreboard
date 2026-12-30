import { Globe } from 'lucide-react';
import React from 'react';

import EntryFlagImage from './EntryFlagImage';

import { JurorMark } from '@/components/jurors/JurorMark';
import type { Juror } from '@/models';
import { isJurorCode } from '@/state/jurors';

/** A voter's flag in the ballots: a country's, a juror's mark, the globe for the Rest of the World. */
const VoterFlag: React.FC<{
  voter: { code: string; name: string; flag?: string };
  size: 'chip' | 'grid';
}> = ({ voter, size }) => {
  if (isJurorCode(voter.code)) {
    return (
      <JurorMark
        juror={voter as Juror}
        size={size === 'chip' ? 14 : 16}
        shape="circle"
      />
    );
  }
  if (voter.code === 'WW' && !voter.flag) {
    return <Globe className="size-3.5 flex-none" aria-hidden />;
  }

  return (
    <EntryFlagImage
      entry={voter}
      className={`flex-none rounded-[2px] object-cover ${
        size === 'chip' ? 'h-3 w-[18px]' : 'h-3.5 w-5'
      }`}
    />
  );
};

export default VoterFlag;
