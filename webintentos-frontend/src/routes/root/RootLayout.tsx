import { Toaster } from "@/components/ui/toaster";
import { useSidebarStore } from "@/store/SidebarStore";
import { cn } from "@/util/utils";
import { Outlet } from "react-router-dom";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";
import { useSidebarHidden } from "./useSidebarHidden";
import { useDebugStore } from "@/store/useDebugStore";
import { GlobalNotificationListener } from "@/components/GlobalNotificationListener";
import { LLMSetupBanner } from "@/components/LLMSetupBanner";
import { SelfHealApiKeyBanner } from "@/components/SelfHealApiKeyBanner";
import { enable2faNotifications } from "@/util/env.ts";

function RootLayout() {
  const collapsed = useSidebarStore((state) => state.collapsed);
  const sidebarHidden = useSidebarHidden({ revealOnNotFound: true });
  const embed = new URLSearchParams(window.location.search).get("embed");
  const isEmbedded = embed === "true";
  const debugStore = useDebugStore();

  const horizontalPadding = cn("lg:pl-64", {
    "lg:pl-16": collapsed,
    "lg:pl-4": isEmbedded,
  });

  return (
    <>
      {!isEmbedded && <Sidebar />}
      <div className="h-full w-full">
        <div className={horizontalPadding}>
          <SelfHealApiKeyBanner />
          <LLMSetupBanner />
          {enable2faNotifications && <GlobalNotificationListener />}
        </div>
        <Header />
        <main
          className={cn("pb-6 lg:pb-8", horizontalPadding, {
            "pt-4 lg:pt-6": !sidebarHidden && !debugStore.isDebugMode,
            "lg:pb-0": debugStore.isDebugMode,
          })}
        >
          <Outlet />
        </main>
      </div>
      <Toaster />
    </>
  );
}

export { RootLayout };
