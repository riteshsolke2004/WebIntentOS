import { BrandMark } from "./BrandMark";
import { cn } from "@/util/utils";

type LogoProps = {
  className?: string;
  showTagline?: boolean;
};

function Logo({ className, showTagline = false }: LogoProps) {
  return (
    <div
      className={cn("inline-flex items-center gap-2.5 select-none", className)}
      aria-label="WebIntentOS"
    >
      <BrandMark className="size-8" />
      <div className="flex flex-col leading-none">
        <div className="flex items-center gap-1.5">
          <span className="text-[15px] font-semibold tracking-tight text-foreground">
            WebIntent
            <span className="bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">
              OS
            </span>
          </span>
        </div>
        {showTagline ? (
          <span className="mt-0.5 text-[10px] font-medium tracking-wide text-muted-foreground">
            Your intent. Executed by AI.
          </span>
        ) : null}
      </div>
    </div>
  );
}

export { Logo };
