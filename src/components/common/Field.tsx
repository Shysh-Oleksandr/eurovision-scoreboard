'use client';
import React, { useId } from 'react';

/** The bare input inside a `Field`. 16px on phones, or iOS zooms the page. */
export const INPUT_CLASS =
  'w-full min-w-0 bg-transparent p-0 border-0 outline-none text-[16px] md:text-[14.5px] font-bold leading-[1.3] text-white';

interface FieldProps {
  /** Its name inside; without one the value stands alone (name it `aria-label`). */
  label?: string;
  htmlFor: string;
  invalid?: boolean;
  className?: string;
  children: React.ReactNode;
}

/** A recessed well with the field's name as a caption inside. */
export const Field = ({
  label,
  htmlFor,
  invalid,
  className = '',
  children,
}: FieldProps) => (
  <label
    htmlFor={htmlFor}
    data-invalid={invalid || undefined}
    className={`dp-field flex flex-col justify-center gap-[3px] min-h-[52px] rounded-xl px-3 py-1.5 cursor-text ${className}`}
  >
    {label && (
      <span className="truncate text-[12px] font-semibold leading-[1.15] text-white/75">
        {label}
      </span>
    )}
    {children}
  </label>
);

/** What went wrong with the field above it. */
export const FieldError = ({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) => (
  <p
    id={id}
    role="alert"
    className="px-0.5 text-[12.5px] font-bold leading-[1.4] text-[var(--badge-red-ink)] text-pretty"
  >
    {children}
  </p>
);

export const FieldHint = ({
  id,
  children,
}: {
  id?: string;
  children: React.ReactNode;
}) => (
  <p
    id={id}
    className="px-0.5 text-[12.5px] font-semibold leading-[1.4] text-white/75 text-pretty"
  >
    {children}
  </p>
);

type NativeProps = Omit<
  React.InputHTMLAttributes<HTMLInputElement>,
  'value' | 'onChange' | 'prefix' | 'className'
>;

interface TextFieldProps extends NativeProps {
  label?: string;
  value?: string;
  /** Gets the text itself; `react-hook-form` passes `field` instead. */
  onValue?: (value: string) => void;
  /** What `register` of react-hook-form returns. */
  field?: React.InputHTMLAttributes<HTMLInputElement>;
  /** A line under the field (rules, where the value shows); an error replaces it. */
  hint?: React.ReactNode;
  error?: React.ReactNode;
  /** A fixed character before the value, like "@". */
  prefix?: string;
  inputClassName?: string;
  className?: string;
  ref?: React.Ref<HTMLInputElement>;
}

/** A line of text: the name inside, a hint or what went wrong under it. */
export const TextField: React.FC<TextFieldProps> = ({
  id: ownId,
  label,
  value,
  onValue,
  field,
  hint,
  error,
  prefix,
  inputClassName = '',
  className = '',
  ref,
  ...input
}) => {
  const treeId = useId();
  const id = ownId ?? treeId;
  const noteId = `${id}-note`;

  const control = (
    <input
      type="text"
      {...input}
      {...(onValue && {
        value,
        onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
          onValue(e.target.value),
      })}
      {...field}
      ref={ref}
      id={id}
      aria-invalid={error ? true : undefined}
      aria-describedby={error || hint ? noteId : undefined}
      className={`${INPUT_CLASS} ${inputClassName}`}
    />
  );

  return (
    <div className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <Field label={label} htmlFor={id} invalid={!!error}>
        {prefix ? (
          <span className="flex items-baseline gap-px">
            <span
              aria-hidden="true"
              className="text-[16px] font-bold leading-[1.3] text-white/70 md:text-[14.5px]"
            >
              {prefix}
            </span>
            {control}
          </span>
        ) : (
          control
        )}
      </Field>
      {error ? (
        <FieldError id={noteId}>{error}</FieldError>
      ) : (
        hint && <FieldHint id={noteId}>{hint}</FieldHint>
      )}
    </div>
  );
};

interface TextAreaFieldProps
  extends Omit<
    React.TextareaHTMLAttributes<HTMLTextAreaElement>,
    'value' | 'onChange' | 'className'
  > {
  label?: string;
  value: string;
  onValue: (value: string) => void;
  hint?: React.ReactNode;
  error?: React.ReactNode;
  ref?: React.Ref<HTMLTextAreaElement>;
}

/** Several lines of text, as `TextField`. */
export const TextAreaField: React.FC<TextAreaFieldProps> = ({
  id: ownId,
  label,
  value,
  onValue,
  hint,
  error,
  rows = 2,
  ...textarea
}) => {
  const treeId = useId();
  const id = ownId ?? treeId;
  const noteId = `${id}-note`;

  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <Field label={label} htmlFor={id} invalid={!!error}>
        <textarea
          {...textarea}
          id={id}
          rows={rows}
          value={value}
          onChange={(e) => onValue(e.target.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? noteId : undefined}
          className={`${INPUT_CLASS} narrow-scrollbar resize-none !leading-[1.4]`}
        />
      </Field>
      {error ? (
        <FieldError id={noteId}>{error}</FieldError>
      ) : (
        hint && <FieldHint id={noteId}>{hint}</FieldHint>
      )}
    </div>
  );
};
