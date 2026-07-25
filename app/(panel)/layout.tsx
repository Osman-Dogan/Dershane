import AuthGuard from "@/components/layout/AuthGuard";
import Sidebar from "@/components/layout/Sidebar";

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthGuard>
      <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900">
        <Sidebar />
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 pt-16 sm:p-4 sm:pt-16 lg:p-6 space-y-4 sm:space-y-6 lg:pt-6">{children}</main>
      </div>
    </AuthGuard>
  );
}
