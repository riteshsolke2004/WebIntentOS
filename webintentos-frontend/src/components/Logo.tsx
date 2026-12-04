import { BrandMark } from "./BrandMark";
import { cn } from "@/util/utils";

type LogoProps = {
  className?: string;
  showTagline?: boolean;
  size?: "md" | "lg";
};

function Logo({ className, showTagline = false, size = "lg" }: LogoProps) {
  const isLarge = size === "lg";
  return (
    <div
      className={cn(
        "inline-flex select-none items-center",
        isLarge ? "gap-3" : "gap-2.5",
        className,
      )}
      aria-label="WebIntentOS"
    >
      <BrandMark className={isLarge ? "size-10" : "size-8"} />
      <div className="flex flex-col leading-none">
        <div className="flex items-center gap-1.5">
          <span
            className={cn(
              "whitespace-nowrap font-bold tracking-tight text-foreground",
              isLarge ? "text-[20px] leading-6" : "text-[15px]",
            )}
          >
            WebIntent
            <span className="bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
              OS
            </span>
          </span>
        </div>
        {showTagline ? (
          <span
            className={cn(
              "whitespace-nowrap font-medium tracking-wide text-muted-foreground",
              isLarge ? "mt-0.5 text-[11px]" : "mt-0.5 text-[10px]",
            )}
          >
            Your intent. Executed by AI.
          </span>
        ) : null}
      </div>
    </div>
  );
}

export { Logo };
