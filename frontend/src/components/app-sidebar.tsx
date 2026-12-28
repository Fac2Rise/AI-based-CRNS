import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  DashboardSquare01Icon,
  Folder01Icon,
  Menu01Icon,
  Settings05Icon,
  UserGroupIcon,
  Database01Icon,
  AddMaleIcon,
  Calendar01Icon,
  FileAudioIcon,
} from "@hugeicons/core-free-icons"

import umtLogo from "@/assets/Logo_UMT.svg"
import { NavMain } from "@/components/nav-main"
import { NavUser } from "@/components/nav-user"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { useAuth, type UserRole } from "@/context/auth-context"

export function UMTIcon({
  className = "h-8 w-8",
  ...props
}: React.ComponentProps<"img">) {
  return (
    <img
      src={umtLogo}
      alt="UMT Logo"
      className={className}
      {...props}
    />
  )
}

interface SidebarNavItem {
  title: string
  url: string
  icon: React.ReactNode
  roles: UserRole[]
}

const NAV_ITEMS: SidebarNavItem[] = [
  {
    title: "Operator Console",
    url: "/opdashboard",
    icon: <HugeiconsIcon icon={UserGroupIcon} strokeWidth={2} />,
    roles: ["STAFF"],
  },
  {
    title: "Dashboard",
    url: "/studentDashboard",
    icon: <HugeiconsIcon icon={DashboardSquare01Icon} strokeWidth={2} />,
    roles: ["STUDENT"],
  },
  {
    title: "Dashboard",
    url: "/admin",
    icon: <HugeiconsIcon icon={DashboardSquare01Icon} strokeWidth={2} />,
    roles: ["ADMIN"],
  },
  {
    title: "Ceremony & Session",
    url: "/ceremony",
    icon: <HugeiconsIcon icon={Calendar01Icon} strokeWidth={2} />,
    roles: ["ADMIN"],
  },
  {
    title: "Data Management",
    url: "/dataManagement",
    icon: <HugeiconsIcon icon={Database01Icon} strokeWidth={2} />,
    roles: ["ADMIN"],
  },
  {
    title: "Batch Generation",
    url: "/batchGeneration",
    icon: <HugeiconsIcon icon={FileAudioIcon} strokeWidth={2} />,
    roles: ["ADMIN"],
  },
  {
    title: "Settings",
    url: "/settings",
    icon: <HugeiconsIcon icon={Settings05Icon} strokeWidth={2} />,
    roles: ["ADMIN"],
  },
  {
    title: "Intake",
    url: "/intake",
    icon: <HugeiconsIcon icon={Folder01Icon} strokeWidth={2} />,
    roles: ["STUDENT"],
  },
  {
    title: "Personal Details",
    url: "/personalDetails",
    icon: <HugeiconsIcon icon={AddMaleIcon} strokeWidth={2} />,
    roles: ["STUDENT"],
  },
  {
    title: "Review",
    url: "/review",
    icon: <HugeiconsIcon icon={Menu01Icon} strokeWidth={2} />,
    roles: ["STUDENT"],
  },
]

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { role, studentName, username } = useAuth()

  const visibleNavItems = React.useMemo(
    () =>
      role
        ? NAV_ITEMS.filter((item) => item.roles.includes(role))
        : [],
    [role]
  )

  const displayName = studentName || username || "User"
  const roleLabel = role
    ? role.charAt(0) + role.slice(1).toLowerCase()
    : "Guest"

  return (
    <Sidebar collapsible="offcanvas" {...props}>
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              className="data-[slot=sidebar-menu-button]:p-1.5! hover:bg-transparent! active:bg-transparent! hover:text-inherit! active:text-inherit! focus-visible:ring-0! cursor-default"
              render={<div />}
            >
              <div className="flex items-center gap-2">
                <UMTIcon className="h-8 w-10" />
                <span className="text-base font-semibold">
                  Universiti Malaysia Terengganu
                </span>
              </div>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={visibleNavItems} />
      </SidebarContent>
      <SidebarFooter>
        <NavUser
          user={{
            name: displayName,
            email: roleLabel,
            avatar: "",
          }}
        />
      </SidebarFooter>
    </Sidebar>
  )
}
