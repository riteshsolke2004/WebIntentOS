import {
  GitHubLogoIcon,
  InfoCircledIcon,
  ReaderIcon,
} from "@radix-ui/react-icons";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";

import { GITHUB_REPO_URL } from "@/util/externalLinks";
import { cn } from "@/util/utils";

type Props = {
  collapsed: boolean;
  billingLink?: { href: string; label: string; icon: ReactNode };
  demoUrl?: string;
};

const AGPL_LICENSE_URL = "https://www.gnu.org/licenses/agpl-3.0.html";

function SidebarResourceLinks({ collapsed, billingLink }: Props) {
  const linkClassName = cn(
    "group flex h-7 items-center rounded-md text-[13px] font-medium leading-5 text-neutral-500 antialiased transition-colors duration-100 hover:bg-neutral-200/70 hover:text-neutral-950 dark:text-neutral-400 dark:hover:bg-white/[0.04] dark:hover:text-neutral-200",
    {
      "w-7 justify-center": collapsed,
      "w-full gap-2.5 px-2": !collapsed,
    },
  );

  const iconClassName =
    "flex size-4 shrink-0 items-center justify-center text-neutral-400 transition-colors duration-100 group-hover:text-neutral-900 dark:text-neutral-500 dark:group-hover:text-neutral-300";

  return (
    <div
      className={cn(
        "border-t border-neutral-200 py-2 dark:border-white/[0.06]",
        {
          "px-2": collapsed,
          "px-3": !collapsed,
        },
      )}
    >
      <div
        className={cn("flex flex-col gap-1", {
          "items-center": collapsed,
        })}
      >
        {billingLink ? (
          <Link
            to={billingLink.href}
            title={collapsed ? billingLink.label : undefined}
            className={cn(
              "group flex h-7 items-center rounded-md border border-green-500/30 bg-green-500/10 text-[13px] font-medium leading-5 text-green-700 antialiased transition-colors duration-100 hover:bg-green-500/15 hover:text-green-800 dark:border-green-400/35 dark:bg-green-400/10 dark:text-green-300 dark:hover:bg-green-400/20 dark:hover:text-green-200",
              {
                "w-7 justify-center": collapsed,
                "w-full gap-2.5 px-2": !collapsed,
              },
            )}
          >
            <span className="flex size-4 shrink-0 items-center justify-center">
              {billingLink.icon}
            </span>
            {!collapsed ? (
              <span className="min-w-0 flex-1 truncate">
                {billingLink.label}
              </span>
            ) : null}
          </Link>
        ) : null}
        <Link
          to="/settings#about"
          title={collapsed ? "About & Attribution" : undefined}
          className={linkClassName}
        >
          <span className={iconClassName}>
            <InfoCircledIcon className="size-4" />
          </span>
          {!collapsed ? (
            <span className="min-w-0 flex-1 truncate">
              About &amp; Credits
            </span>
          ) : null}
        </Link>
        <a
          href={GITHUB_REPO_URL}
          target="_blank"
          rel="noopener noreferrer"
          title={collapsed ? "Upstream Skyvern on GitHub" : undefined}
          className={linkClassName}
        >
          <span className={iconClassName}>
            <GitHubLogoIcon className="size-4" />
          </span>
          {!collapsed ? (
            <span className="min-w-0 flex-1 truncate">Based on Skyvern</span>
          ) : null}
        </a>
        <a
          href={AGPL_LICENSE_URL}
          target="_blank"
          rel="noopener noreferrer"
          title={collapsed ? "AGPL-3.0 License" : undefined}
          className={linkClassName}
        >
          <span className={iconClassName}>
            <ReaderIcon className="size-4" />
          </span>
          {!collapsed ? (
            <span className="min-w-0 flex-1 truncate">AGPL-3.0 License</span>
          ) : null}
        </a>
      </div>
    </div>
  );
}

export { SidebarResourceLinks };
