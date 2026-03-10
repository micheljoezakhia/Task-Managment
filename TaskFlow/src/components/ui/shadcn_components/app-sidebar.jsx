import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
} from "@/components/ui/shadcn_components/sidebar";
import {
  Activity,
  Home,
  Inbox,
  Settings,
  Warehouse,
  ShieldCheck,
  Calendar,
  Car,
  Headset,
  Package,
  FileText,
  BarChart3,
} from "lucide-react";
import LanguageSwitcher from "../Home/LanguageSwitcher";
import { useAuth } from "@/hooks/useAuth";

const basePath = import.meta.env.MODE === "development" ? "" : "/TaskFlow";

export function AppSidebar() {
  const { isAdmin, teamIds } = useAuth();

  const canSeeOffers =
    isAdmin || (Array.isArray(teamIds) && teamIds.some((id) => Number(id) === 11));

  return (
    <Sidebar className="w-64 h-screen border-r bg-gray-300 md:flex hidden">
      <SidebarContent className="flex h-full flex-col px-3 py-4 bg-gray-300">
        {/* App title */}
        <div className="mb-6 flex items-center gap-2 px-2 text-xl font-semibold text-gray-800">
          <Activity className="h-10 w-5" />
          TaskFlow
        </div>

        {/* ===================== MAIN ===================== */}
        <SidebarGroup>
          <SidebarGroupLabel className="px-2 text-xs font-medium uppercase tracking-wide text-gray-500">
            Main
          </SidebarGroupLabel>

          <SidebarGroupContent>
            <SidebarMenu className="mt-2 space-y-1">
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <a href={`${basePath}/`} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-gray-700 hover:bg-gray-200">
                    <Home className="h-4 w-4" />
                    Home
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>

              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <a href={`${basePath}/Projects`} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-gray-700 hover:bg-gray-200">
                    <Inbox className="h-4 w-4" />
                    Projects
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {canSeeOffers && (
                <SidebarMenuItem>
                  <SidebarMenuButton asChild>
                    <a href={`${basePath}/offers`} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-gray-700 hover:bg-gray-200">
                      <Inbox className="h-4 w-4" />
                      Offers / Leads
                    </a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              )}

              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <a href={`${basePath}/Distributions`} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-gray-700 hover:bg-gray-200">
                    <Package className="h-4 w-4" />
                    Distributions
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>

              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <a href={`${basePath}/after-sales`} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-gray-700 hover:bg-gray-200">
                    <Headset className="h-4 w-4" />
                    After Sales
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <a
                    href={`${basePath}/customers`}
                    className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-gray-700 hover:bg-gray-200"
                  >
                    <Calendar className="h-4 w-4" />
                    Customers
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {/* ===================== OPERATIONS ===================== */}
        <SidebarGroup className="mt-4">
          <SidebarGroupLabel className="px-2 text-xs font-medium uppercase tracking-wide text-gray-500">
            Operations
          </SidebarGroupLabel>

          <SidebarGroupContent>
            <SidebarMenu className="mt-2 space-y-1">
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <a href={`${basePath}/inventory`} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-gray-700 hover:bg-gray-200">
                    <Warehouse className="h-4 w-4" />
                    Inventory
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>

              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <a href={`${basePath}/cars`} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-gray-700 hover:bg-gray-200">
                    <Car className="h-4 w-4" />
                    Cars
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>

              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <a href={`${basePath}/safety`} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-gray-700 hover:bg-gray-200">
                    <ShieldCheck className="h-4 w-4" />
                    Safety
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>

              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <a
                    href={`${basePath}/hr-forms`}
                    className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-gray-700 hover:bg-gray-200"
                  >
                    <FileText className="h-4 w-4" />
                    HR Forms
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
        {/* ===================== STATISTICS ===================== */}
<SidebarGroup className="mt-4">
  <SidebarGroupLabel className="px-2 text-xs font-medium uppercase tracking-wide text-gray-500">
    Analytics
  </SidebarGroupLabel>

  <SidebarGroupContent>
    <SidebarMenu className="mt-2 space-y-1">
      <SidebarMenuItem>
        <SidebarMenuButton asChild>
          <a
            href={`${basePath}/statistics`}
            className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-gray-700 hover:bg-gray-200"
          >
            <BarChart3 className="h-4 w-4" />
            Statistics
          </a>
        </SidebarMenuButton>
      </SidebarMenuItem>
    </SidebarMenu>
  </SidebarGroupContent>
</SidebarGroup>


        {/* ===================== SETTINGS (BOTTOM) ===================== */}
        <div className="mt-auto">
          <SidebarMenu className="space-y-1 px-2">
            <SidebarMenuItem>
              <SidebarMenuButton asChild>
                <a href={`${basePath}/settings`} className="flex items-center gap-3 rounded-md px-3 py-2 text-sm text-gray-700 hover:bg-gray-200">
                  <Settings className="h-4 w-4" />
                  Settings
                </a>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>

          <div className="px-2 pt-6">
            <LanguageSwitcher />
          </div>
        </div>
      </SidebarContent>
    </Sidebar>
  );
}
