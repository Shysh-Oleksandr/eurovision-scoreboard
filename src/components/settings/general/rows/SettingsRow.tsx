import React, { ReactNode } from 'react';

import { Highlight } from './Highlight';

interface SettingsRowProps {
  label: string;
  hint?: string;
  query?: string;
  /** The control: beside the words while both fit, else under them. */
  children?: ReactNode;
  /** The control stays beside the words at any width (a switch, a button). */
  keepBeside?: boolean;
  labelId?: string;
}

/** A setting's name and what it does. */
export const RowText: React.FC<
  Pick<SettingsRowProps, 'label' | 'hint' | 'query' | 'labelId'>
> = ({ label, hint, query, labelId }) => (
  <span className="dp-set-text">
    <b id={labelId}>
      <Highlight text={label} query={query} />
    </b>
    {hint && (
      <small>
        <Highlight text={hint} query={query} />
      </small>
    )}
  </span>
);

/** One setting: its name, one line about it, its control. */
export const SettingsRow: React.FC<SettingsRowProps> = ({
  children,
  keepBeside = false,
  ...text
}) => (
  <div className="dp-set-line" data-beside={keepBeside || undefined}>
    <RowText {...text} />
    {children}
  </div>
);
