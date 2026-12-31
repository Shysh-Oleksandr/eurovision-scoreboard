import React, { useId } from 'react';

interface SectionGroupProps {
  title: string;
  /** At the right of the title: a link or a button. */
  end?: React.ReactNode;
  /** One line under the title. */
  hint?: string;
  className?: string;
  children: React.ReactNode;
}

/** A titled part of a section. */
const SectionGroup: React.FC<SectionGroupProps> = ({
  title,
  end,
  hint,
  className = '',
  children,
}) => {
  const id = useId();

  return (
    <section aria-labelledby={id} className={`dp-te-group ${className}`}>
      <div className="dp-te-group-head">
        <h3 id={id}>{title}</h3>
        {end}
      </div>
      {hint && <p className="dp-te-hint">{hint}</p>}
      {children}
    </section>
  );
};

export default SectionGroup;
