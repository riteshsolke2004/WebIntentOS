// import { useContext } from "react";
import {
  CalendarIcon,
  CounterClockwiseClockIcon,
  DesktopIcon,
  // GearIcon,
  GlobeIcon,
  // InfoCircledIcon,
  LightningBoltIcon,
  ListBulletIcon,
  PersonIcon,
  PlusIcon,
  ReloadIcon,
  RocketIcon,
  // Share1Icon,
  // TokensIcon,
} from "@radix-ui/react-icons";

import { CompassIcon } from "@/components/icons/CompassIcon";
// import { KeyIcon } from "@/components/icons/KeyIcon";
import {
  SidebarTreeNav,
  type SidebarNavItem,
} from "@/components/SidebarTreeNav";
import { defaultWorkflowRequest } from "@/routes/workflows/defaultWorkflowRequest";
import { useCreateWorkflowMutation } from "@/routes/workflows/hooks/useCreateWorkflowMutation";
// import { OidcAuthContext } from "@/store/OnPremOidcContext";
// import { usePageSlots } from "@/store/PageSlots";

// const MANAGE_ORGANIZATION_CAPABILITY = "organization.rbac.manage";

type Props = {
  collapsed?: boolean;
};

function SideNav({ collapsed }: Props = {}) {
  const createWorkflowMutation = useCreateWorkflowMutation();
  // const { enabled: oidcEnabled } = useContext(OidcAuthContext);
  // const { permissions } = usePageSlots();
  // const canManageOrganization =
  //   permissions?.status === "ready" &&
  //   permissions.data.capabilities.some(
  //     (permission) =>
  //       permission.capability === MANAGE_ORGANIZATION_CAPABILITY &&
  //       permission.allowed,
  //   );

  const navItems: Array<SidebarNavItem> = [
    {
      label: "Overview",
      to: "/discover",
      icon: <CompassIcon className="size-4" />,
    },
    {
      label: "Tasks",
      to: "/tasks",
      icon: <RocketIcon className="size-4" />,
    },
    {
      label: "Browser Sessions",
      to: "/browser-sessions",
      icon: <GlobeIcon className="size-4" />,
      defaultOpen: false,
      children: [
        {
          label: "Sessions",
          to: "/browser-sessions",
          icon: <DesktopIcon className="size-3.5" />,
        },
        {
          label: "Browser Profiles",
          to: "/browser-profiles",
          icon: <PersonIcon className="size-3.5" />,
        },
      ],
    },
    {
      label: "Workflow Studio",
      to: "/agents",
      icon: <LightningBoltIcon className="size-4" />,
      children: [
        {
          label: createWorkflowMutation.isPending
            ? "Creating..."
            : "New Workflow",
          icon: createWorkflowMutation.isPending ? (
            <ReloadIcon className="size-3.5 animate-spin" />
          ) : (
            <PlusIcon className="size-3.5" />
          ),
          onClick: () => {
            if (createWorkflowMutation.isPending) {
              return;
            }
            createWorkflowMutation.mutate({
              ...defaultWorkflowRequest,
              _via: "sidebar",
            });
          },
          disabled: createWorkflowMutation.isPending,
        },
        {
          label: "All Workflows",
          to: "/agents",
          icon: <ListBulletIcon className="size-3.5" />,
        },
        {
          label: "Schedules",
          to: "/schedules",
          icon: <CalendarIcon className="size-3.5" />,
        },
      ],
    },
    {
      label: "Task History",
      to: "/runs",
      icon: <CounterClockwiseClockIcon className="size-4" />,
    },
    // Commented out Settings section from sidebar UI (routes remain intact)
    // {
    //   label: "Settings",
    //   to: "/settings",
    //   icon: <GearIcon className="size-4" />,
    //   defaultOpen: false,
    //   children: [
    //     {
    //       label: "General",
    //       to: "/settings",
    //       icon: <GearIcon className="size-3.5" />,
    //     },
    //     {
    //       label: "Credentials",
    //       to: "/credentials",
    //       icon: <KeyIcon className="size-3.5" />,
    //     },
    //     {
    //       label: "Integrations",
    //       to: "/integrations",
    //       icon: <Share1Icon className="size-3.5" />,
    //     },
    //     ...(oidcEnabled && canManageOrganization
    //       ? [
    //           {
    //             label: "Members",
    //             to: "/settings/members",
    //             icon: <PersonIcon className="size-3.5" />,
    //           },
    //         ]
    //       : []),
    //     {
    //       label: "Labels",
    //       to: "/settings/labels",
    //       icon: <TokensIcon className="size-3.5" />,
    //     },
    //     {
    //       label: "About & Credits",
    //       to: "/settings#about",
    //       icon: <InfoCircledIcon className="size-3.5" />,
    //     },
    //   ],
    // },
  ];

  return <SidebarTreeNav items={navItems} collapsed={collapsed} />;
}

export { SideNav };
