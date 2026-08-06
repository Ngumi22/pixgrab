import { type ButtonHTMLAttributes } from "react";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "ghost";
  size?: "sm" | "md";
}

const variants = {
  primary: "bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-40",
  ghost: "border border-neutral-300 hover:border-neutral-400 disabled:opacity-40",
} as const;

const sizes = {
  sm: "px-3 py-1.5 text-xs",
  md: "px-4 py-2 text-sm",
} as const;

export default function Button({
  variant = "primary",
  size = "md",
  className = "",
  children,
  ...props
}: Props) {
  return (
    <button
      {...props}
      className={`rounded font-medium transition whitespace-nowrap ${variants[variant]} ${sizes[size]} ${className}`}
    >
      {children}
    </button>
  );
}
