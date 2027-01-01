'use client';
import { CircleQuestionMark } from 'lucide-react';
import { useTranslations } from 'next-intl';

import Button from '@/components/common/Button';
import { openHelp } from '@/state/helpStore';

/** Help in the setup's header; the window itself is `HelpHost`'s. */
const HelpButton = () => {
  const t = useTranslations('help');

  return (
    <Button
      onClick={openHelp}
      aria-label={t('title')}
      title={t('title')}
      variant="surface"
      size="lg"
      Icon={<CircleQuestionMark className="size-[21px]" />}
    />
  );
};

export default HelpButton;
