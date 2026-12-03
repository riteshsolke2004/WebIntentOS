import { BrandMark } from "./BrandMark";
import { cn } from "@/util/utils";

type LogoMinimizedProps = {
  className?: string;
};

function LogoMinimized({ className }: LogoMinimizedProps) {
  return (
    <span
      className={cn("inline-flex items-center justify-center", className)}
      aria-label="WebIntentOS"
    >
      <BrandMark className="size-8" />
    </span>
  );
}

export { LogoMinimized };
