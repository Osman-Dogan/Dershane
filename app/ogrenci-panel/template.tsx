// bkz. app/(panel)/template.tsx — aynı gerekçe: her navigasyonda yeniden mount
// olup içerik geçiş animasyonunu tetiklemesi için.
export default function OgrenciPanelTemplate({ children }: { children: React.ReactNode }) {
  return <div className="animate-content-in">{children}</div>;
}
