import React from 'react';

interface EditorNoticeProps {
  text: string;
  action: string;
  onAction: () => void;
  /** Something went wrong: the dot is red, and it's read out at once. */
  isProblem?: boolean;
  disabled?: boolean;
}

/** One line over the open section, with one thing to do about it. */
const EditorNotice: React.FC<EditorNoticeProps> = ({
  text,
  action,
  onAction,
  isProblem = false,
  disabled,
}) => (
  <div
    role={isProblem ? 'alert' : 'status'}
    className={`dp-te-notice ${isProblem ? 'is-problem' : ''}`}
  >
    <span>{text}</span>
    <button type="button" onClick={onAction} disabled={disabled}>
      {action}
    </button>
  </div>
);

export default EditorNotice;
