import { useId } from "react";
import { cn } from "@/util/utils";

type BrandMarkProps = {
  className?: string;
};

function BrandMark({ className }: BrandMarkProps) {
  const uid = useId().replace(/:/g, "");
  const bgId = `wios-bg-${uid}`;
  const strokeId = `wios-stroke-${uid}`;

  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className={cn("size-8 shrink-0", className)}
    >
      <defs>
        <linearGradient
          id={bgId}
          x1="8"
          y1="6"
          x2="56"
          y2="58"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#131c31" />
          <stop offset="100%" stopColor="#080b12" />
        </linearGradient>
        <linearGradient
          id={strokeId}
          x1="15"
          y1="20"
          x2="49"
          y2="44"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor="#818cf8" />
          <stop offset="55%" stopColor="#6366f1" />
          <stop offset="100%" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <rect
        x="3"
        y="3"
        width="58"
        height="58"
        rx="16"
        fill={`url(#${bgId})`}
        className="stroke-border"
        strokeWidth="2"
      />
      <path
        d="M17 22L24.5 42L32 25.5L39.5 42L47 22"
        stroke={`url(#${strokeId})`}
        strokeWidth="4.25"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="47" cy="22" r="3" fill="#22d3ee" />
    </svg>
  );
}

export { BrandMark };
