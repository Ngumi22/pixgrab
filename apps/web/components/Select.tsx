import { type SelectHTMLAttributes } from "react";

interface Option { value: string; label: string }

interface Props extends SelectHTMLAttributes<HTMLSelectElement> {
  options: Option[];
}

export default function Select({ options, className = "", ...props }: Props) {
  return (
    <select
      {...props}
      className={`w-full border border-neutral-300 rounded px-2 py-1.5 text-sm bg-white focus:outline-none focus:ring-1 focus:ring-teal-600 ${className}`}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}
