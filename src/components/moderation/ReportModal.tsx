'use client';

import { useTranslations } from 'next-intl';
import React, { useEffect, useState } from 'react';

import { blockDisplayName } from './useBlockActions';

import { useBlockedUserIds, useBlockUserMutation } from '@/api/blocks';
import { REPORT_REASONS, ReportReason, useReportMutation } from '@/api/reports';
import { Checkbox } from '@/components/common/Checkbox';
import ChoiceRow from '@/components/common/ChoiceRow';
import { TextAreaField } from '@/components/common/Field';
import Dialog from '@/components/common/Modal/Dialog';
import SignInButtons from '@/components/common/SignInButtons';
import { toast } from '@/helpers/toast';
import { playHaptic } from '@/native/haptics';
import {
  type ReportTarget,
  useReportDialogStore,
} from '@/state/reportDialogStore';
import { useAuthStore } from '@/state/useAuthStore';

const DETAILS_MAX_LENGTH = 500;

/**
 * Report a theme, contest, design, font or user: a reason, an optional note
 * and, for someone else's content, "Also block". One report per user and
 * target; the server answers a repeat with `alreadyReported`.
 */
const ReportModal: React.FC = () => {
  const t = useTranslations('moderation');
  const target = useReportDialogStore((s) => s.target);
  const close = useReportDialogStore((s) => s.close);
  const user = useAuthStore((s) => s.user);
  const blockedIds = useBlockedUserIds();
  const { mutateAsync: report, isPending: isReporting } = useReportMutation();
  const { mutateAsync: block, isPending: isBlocking } = useBlockUserMutation();

  // The last target stays rendered while the modal animates out.
  const [shown, setShown] = useState<ReportTarget | null>(target);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [details, setDetails] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(false);

  useEffect(() => {
    if (!target) return;
    setShown(target);
    setReason(null);
    setDetails('');
    setAlsoBlock(false);
  }, [target]);

  const isBusy = isReporting || isBlocking;
  const blockCandidate =
    shown?.type === 'profile'
      ? { _id: shown.id, name: shown.name }
      : shown?.creator;
  const canOfferBlock =
    !!user &&
    !!blockCandidate &&
    blockCandidate._id !== user._id &&
    !blockedIds.has(blockCandidate._id);

  const submit = async () => {
    if (!shown || !reason) return;
    try {
      const res = await report({
        targetType: shown.type,
        targetId: shown.id,
        reason,
        details: details.trim() || undefined,
      });

      toast.success(res.alreadyReported ? t('already') : t('thanks'));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('failed'));

      return;
    }

    if (alsoBlock && canOfferBlock && blockCandidate) {
      const name = blockDisplayName(blockCandidate);

      try {
        await block(blockCandidate._id);
        toast.success(t('blocked', { name }));
      } catch {
        toast.error(t('blockFailed'));
      }
    }
    close();
  };

  return (
    <Dialog
      isOpen={!!target}
      onClose={() => {
        if (!isBusy) close();
      }}
      onClosed={() => setShown(null)}
      // Above every modal a report can be opened from (profiles sit at 1100-1102).
      overlayClassName="!z-[1110]"
      dataTheme={shown?.dataTheme}
      title={
        shown &&
        t(shown.type === 'profile' ? 'reportUserTitle' : 'reportTitle', {
          name: shown.name,
        })
      }
      text={t(user ? 'reportBody' : 'signInToReport')}
      action={
        user
          ? {
              label: t('send'),
              onClick: () => void submit(),
              // No reason is picked for them: a careless report is mislabelled.
              disabled: !reason,
              isLoading: isBusy,
            }
          : undefined
      }
    >
      {shown &&
        (user ? (
          <div className="flex flex-col gap-4">
            <div
              role="radiogroup"
              aria-label={t('reason')}
              className="flex flex-col gap-2"
            >
              {REPORT_REASONS.map((value) => (
                <ChoiceRow
                  key={value}
                  type="radio"
                  name="report-reason"
                  checked={reason === value}
                  onChange={() => {
                    playHaptic({ id: 'selection' });
                    setReason(value);
                  }}
                  title={t(`reasons.${value}`)}
                />
              ))}
            </div>

            <TextAreaField
              id="report-details"
              label={t('details')}
              placeholder={t('detailsPlaceholder')}
              value={details}
              onValue={setDetails}
              maxLength={DETAILS_MAX_LENGTH}
            />

            {canOfferBlock && blockCandidate && (
              <Checkbox
                id="report-also-block"
                label={t('alsoBlock', {
                  name: blockDisplayName(blockCandidate),
                })}
                checked={alsoBlock}
                onChange={(e) => setAlsoBlock(e.target.checked)}
              />
            )}
          </div>
        ) : (
          <SignInButtons size="md" />
        ))}
    </Dialog>
  );
};

export default ReportModal;
