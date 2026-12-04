import { NavigationHamburgerMenu } from "./NavigationHamburgerMenu";
import { useSidebarHidden } from "./useSidebarHidden";
import { Button } from "@/components/ui/button";
import { useContext } from "react";
import { OidcAuthContext } from "@/store/OnPremOidcContext";
import { cn } from "@/util/utils";

function Header() {
  const sidebarHidden = useSidebarHidden({ revealOnNotFound: true });
  const { enabled, user, signOut } = useContext(OidcAuthContext);

  if (sidebarHidden) {
    return null;
  }

  const hasSignOut = Boolean(enabled && user);

  return (
    <header className={cn({ "lg:hidden": !hasSignOut })}>
      <div className="flex h-14 items-center justify-between border-b border-border/60 px-4 lg:h-14 lg:border-b-0 lg:px-6">
        <NavigationHamburgerMenu />
        {hasSignOut && (
          <Button
            className="ml-auto"
            variant="ghost"
            onClick={() => void signOut()}
          >
            Sign out
          </Button>
        )}
      </div>
    </header>
  );
}

export { Header };
