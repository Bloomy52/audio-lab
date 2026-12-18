import { useEffect, useState } from "react";
import type { InputHTMLAttributes } from "react";

type Props = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "value" | "onChange"
> & {
  /** Undefined shows an empty field. */
  value: number | undefined;
  onChange: (value: number) => void;
};

/**
 * A number input that can be cleared while typing. The text is kept as a
 * draft and only a finite number is passed on; leaving the field empty or
 * invalid restores the last value instead of turning it into 0.
 */
export function NumberField({ value, onChange, onBlur, ...rest }: Props) {
  const shown = value === undefined ? "" : String(value);
  const [draft, setDraft] = useState(shown);
  // Follow outside changes, but keep a draft that already reads as the value
  // (such as "1." on the way to "1.5").
  useEffect(() => {
    setDraft((d) => (d.trim() !== "" && Number(d) === value ? d : shown));
  }, [value, shown]);
  return (
    <input
      {...rest}
      type="number"
      value={draft}
      onChange={(e) => {
        setDraft(e.target.value);
        const n = e.target.valueAsNumber;
        if (e.target.value.trim() !== "" && Number.isFinite(n)) onChange(n);
      }}
      onBlur={(e) => {
        setDraft(shown);
        onBlur?.(e);
      }}
    />
  );
}
