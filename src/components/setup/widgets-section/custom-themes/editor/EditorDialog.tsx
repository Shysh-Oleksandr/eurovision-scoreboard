import React, { useId } from 'react';

import Modal from '@/components/common/Modal/Modal';

interface EditorDialogProps {
  title: string;
  /** Under the title. */
  text?: string;
  onClose: () => void;
  /** The buttons, the main one last. */
  footer: React.ReactNode;
  children?: React.ReactNode;
}

/** A small dialog over the editor; a sheet from the bottom on phones. */
const EditorDialog: React.FC<EditorDialogProps> = ({
  title,
  text,
  onClose,
  footer,
  children,
}) => {
  const id = useId();

  return (
    <Modal
      isOpen
      onClose={onClose}
      ariaLabelledBy={`${id}-title`}
      ariaDescribedBy={text ? `${id}-text` : undefined}
      openDelay={0}
      unstyledSurface
      overlayClassName="dp-te-dialog-overlay !z-[1003]"
      containerClassName="dp-te-dialog dp-flat !mx-0"
      contentClassName="!p-0 !max-h-none !overflow-visible"
    >
      <h2 id={`${id}-title`}>{title}</h2>
      {text && <p id={`${id}-text`}>{text}</p>}
      {children}
      <div className="dp-te-dialog-foot">{footer}</div>
    </Modal>
  );
};

export default EditorDialog;
