import AuthGuard from "@/components/layout/AuthGuard";
import Sidebar from "@/components/layout/Sidebar";
import Topbar from "@/components/layout/Topbar";

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <div className="flex h-screen overflow-hidden bg-background text-primary">
        <Sidebar />
        <div className="flex-1 flex flex-col overflow-hidden">
          <Topbar />
          <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 pt-16 sm:p-4 sm:pt-16 lg:p-8 lg:pt-8 space-y-4 sm:space-y-6 max-w-[1440px] w-full mx-auto">{children}</main>
        </div>
      </div>
    </AuthGuard>
  );
}
