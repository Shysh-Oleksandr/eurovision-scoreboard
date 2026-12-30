import { Check } from 'lucide-react';
import React from 'react';

import { playHaptic } from '@/native/haptics';

interface EditorToggleProps {
  label: string;
  pressed: boolean;
  onChange: (pressed: boolean) => void;
}

/** An on/off option: a pressed button with its check. */
const EditorToggle: React.FC<EditorToggleProps> = ({
  label,
  pressed,
  onChange,
}) => (
  <button
    type="button"
    aria-pressed={pressed}
    onClick={() => {
      playHaptic({ id: 'toggle', on: !pressed });
      onChange(!pressed);
    }}
    className={`dp-te-toggle ${pressed ? 'is-on' : ''}`}
  >
    <i aria-hidden>
      <Check className="size-3" strokeWidth={3.4} />
    </i>
    {label}
  </button>
);

export default EditorToggle;
