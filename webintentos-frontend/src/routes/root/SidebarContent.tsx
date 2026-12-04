import { Logo } from "@/components/Logo";
import { LogoMinimized } from "@/components/LogoMinimized";
// import { SidebarResourceLinks } from "@/components/SidebarResourceLinks";
import { ThemeToggle } from "@/components/ThemeSwitch";
import { useSidebarStore } from "@/store/SidebarStore";
import { Link } from "react-router-dom";
import { SideNav } from "./SideNav";
import { cn } from "@/util/utils";
import { Button } from "@/components/ui/button";
import { ChevronLeftIcon, ChevronRightIcon } from "@radix-ui/react-icons";

type Props = {
  useCollapsedState?: boolean;
};

function SidebarContent({ useCollapsedState }: Props) {
  const { collapsed: collapsedState, setCollapsed } = useSidebarStore();
  const collapsed = useCollapsedState ? collapsedState : false;

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <Link to="/" className="block shrink-0">
        <div
          className={cn(
            "flex h-20 items-center border-b border-neutral-200/70 dark:border-white/[0.06]",
            {
              "w-16 justify-center px-0": collapsed,
              "justify-start px-4": !collapsed,
            },
          )}
        >
          {collapsed ? <LogoMinimized /> : <Logo showTagline size="lg" />}
        </div>
      </Link>
      <div
        className={cn("flex-1 overflow-y-auto", {
          "px-2": collapsed,
          "px-3": !collapsed,
        })}
      >
        <SideNav collapsed={collapsed} />
      </div>
      {/* Commented out bottom sidebar links (About & Credits, Based on Skyvern, AGPL-3.0 License); attribution remains in Settings > About & Credits */}
      {/* <SidebarResourceLinks collapsed={collapsed} /> */}
      <div
        className={cn(
          "mt-auto flex min-h-14 items-center border-t border-neutral-200 dark:border-white/[0.06]",
          {
            "justify-center": collapsed,
            "justify-end gap-2 px-3": !collapsed,
          },
        )}
      >
        {!collapsed ? <ThemeToggle /> : null}
        {useCollapsedState ? (
          <Button
            size="icon"
            variant="ghost"
            className="size-8 text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-950 dark:hover:bg-white/[0.04] dark:hover:text-neutral-200"
            onClick={() => {
              setCollapsed(!collapsed);
            }}
          >
            {collapsed ? (
              <ChevronRightIcon className="h-6 w-6" />
            ) : (
              <ChevronLeftIcon className="h-6 w-6" />
            )}
          </Button>
        ) : null}
      </div>
    </div>
  );
}

export { SidebarContent };
