import React from 'react';

import Dialog from './Dialog';

interface SharedCardDialogProps {
  /** What the link opened: Theme, Contest, Season. */
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

/** A theme, contest or season opened by its link: its library card, alone. */
const SharedCardDialog: React.FC<SharedCardDialogProps> = ({
  title,
  onClose,
  children,
}) => (
  <Dialog
    isOpen
    onClose={onClose}
    overlayClassName="!z-[1002]"
    width={780}
    title={title}
  >
    {children}
  </Dialog>
);

export default SharedCardDialog;
