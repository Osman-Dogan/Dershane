import StudentAuthGuard from "@/components/layout/StudentAuthGuard";
import StudentSidebar from "@/components/layout/StudentSidebar";

export default function OgrenciPanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <StudentAuthGuard>
      <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900">
        <StudentSidebar />
        <main className="flex-1 overflow-y-auto overflow-x-hidden p-3 pt-16 sm:p-4 sm:pt-16 lg:p-6 space-y-4 sm:space-y-6 lg:pt-6">{children}</main>
      </div>
    </StudentAuthGuard>
  );
}
