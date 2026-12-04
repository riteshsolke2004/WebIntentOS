import { Logo } from "@/components/Logo";
import { LogoMinimized } from "@/components/LogoMinimized";
// import { SidebarResourceLinks } from "@/components/SidebarResourceLinks";
import { ThemeToggle } from "@/components/ThemeSwitch";
import { useAuth } from "@/store/AuthContext";
import { useSidebarStore } from "@/store/SidebarStore";
import { Link, useNavigate } from "react-router-dom";
import { SideNav } from "./SideNav";
import { cn } from "@/util/utils";
import { Button } from "@/components/ui/button";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ExitIcon,
} from "@radix-ui/react-icons";

type Props = {
  useCollapsedState?: boolean;
};

function SidebarContent({ useCollapsedState }: Props) {
  const { collapsed: collapsedState, setCollapsed } = useSidebarStore();
  const collapsed = useCollapsedState ? collapsedState : false;
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    void logout().finally(() => {
      navigate("/", { replace: true });
    });
  };

  const initials = user?.full_name
    ? user.full_name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]?.toUpperCase() ?? "")
        .join("")
    : "U";

  return (
    <div className="flex h-full flex-col overflow-y-auto">
      <Link to="/discover" className="block shrink-0">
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
      {user ? (
        <div
          className={cn(
            "border-t border-neutral-200 px-3 py-2.5 dark:border-white/[0.06]",
            {
              "flex justify-center px-0": collapsed,
            },
          )}
        >
          {collapsed ? (
            <Button
              type="button"
              size="icon"
              variant="ghost"
              title="Log out"
              aria-label="Log out"
              onClick={handleLogout}
              className="size-9 text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-950 dark:hover:bg-white/[0.04] dark:hover:text-neutral-200"
            >
              <ExitIcon className="size-4" />
            </Button>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2.5">
                {user.avatar_url ? (
                  <img
                    src={user.avatar_url}
                    alt={user.full_name}
                    className="size-8 shrink-0 rounded-full object-cover"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="flex size-8 shrink-0 items-center justify-center rounded-full border border-brand/30 bg-brand-soft/70 text-xs font-semibold text-brand">
                    {initials}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-foreground">
                    {user.full_name}
                  </p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    {user.email}
                  </p>
                </div>
              </div>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                title="Log out"
                aria-label="Log out"
                onClick={handleLogout}
                className="size-8 shrink-0 text-neutral-500 hover:bg-neutral-200/70 hover:text-neutral-950 dark:hover:bg-white/[0.04] dark:hover:text-neutral-200"
              >
                <ExitIcon className="size-4" />
              </Button>
            </div>
          )}
        </div>
      ) : null}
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
