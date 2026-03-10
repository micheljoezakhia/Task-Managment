import {
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/shadcn_components/sidebar";
import { AppSidebar } from "@/components/ui/shadcn_components/app-sidebar";
import { Outlet } from "react-router-dom";
import UserAccount from "@/components/ui/UserAccount";
import { Toaster } from "sonner";
import Notifications from "@/components/ui/Home/Notifications";
import { useAuth } from "@/hooks/useAuth";

export default function Layout() {
  const { userId } = useAuth();
  return (
    <SidebarProvider>
      {/* Sonner */}
      <Toaster position="top-right" richColors />
      {/* 🔔 GLOBAL NOTIFICATION LISTENER (NO UI) */}
      {userId && (
        <div className="hidden">
          <Notifications userId={userId} />
        </div>
      )}
      <div className="flex min-h-screen w-full">
        <AppSidebar />

        {/* Main column */}
        <div className="flex flex-1 flex-col min-w-0">
          {/* ✅ FIXED HEADER */}
          <header className="fixed top-0 z-40 flex h-14 w-full items-center border-b bg-white px-3 sm:px-4">
            <div className="flex items-center gap-2 sm:gap-3">
              <SidebarTrigger className="rounded-md p-2 hover:bg-gray-100" />
              <div className="h-5 w-px bg-gray-200" />
            </div>

            <div className="ml-auto">
              <UserAccount />
            </div>
          </header>

          {/* ✅ OFFSET CONTENT BELOW FIXED HEADER */}
          <main className="flex-1 overflow-x-hidden overflow-y-auto bg-gray-50 pt-14">
            <div className="min-h-full">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
