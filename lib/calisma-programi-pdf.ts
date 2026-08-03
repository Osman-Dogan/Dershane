import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { registerTurkishFont } from "./pdf-report";
import { ALAN_SABLONLARI, DAYS, SABIT_HATIRLATICI, type ProgramCells } from "./calisma-programi";
import type { StudentAlan } from "./types";

export interface CalismaProgramiPdfOptions {
  studentName: string;
  classLabel: string;
  alan: StudentAlan;
  weekStart: string; // ISO: 2026-07-13
  cells: ProgramCells;
  programName?: string;
}

function formatDateTR(d: Date): string {
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}.${mm}.${d.getFullYear()}`;
}

// Mockup'taki downloadPDF() ile birebir aynı düzen — landscape, metin tabanlı
// (seçilebilir/aranabilir) tablo + altta sabit hatırlatıcı şeridi.
export function downloadCalismaProgramiPdf({ studentName, classLabel, alan, weekStart, cells, programName }: CalismaProgramiPdfOptions) {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  registerTurkishFont(doc);
  const dersler = ALAN_SABLONLARI[alan];

  const [y, m, d] = weekStart.split("-").map(Number);
  const start = new Date(y || new Date().getFullYear(), (m || 1) - 1, d || 1);
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const weekRange = `${formatDateTR(start)} - ${formatDateTR(end)}`;

  doc.setFont("Roboto", "bold");
  doc.setFontSize(13);
  doc.setTextColor(15, 23, 42);
  doc.text(programName ? programName.toLocaleUpperCase("tr") : `DERS ÇALIŞMA PROGRAMI — ${alan.toLocaleUpperCase("tr")}`, 14, 12);
  doc.setFont("Roboto", "normal");
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`${studentName}  ·  ${classLabel}  ·  Hafta: ${weekRange}`, 14, 18);

  const head = [["GÜN", ...dersler]];
  const body = DAYS.map((day) => [day, ...dersler.map((ders) => cells[`${day}_${ders}`] || "-")]);

  autoTable(doc, {
    head,
    body,
    startY: 22,
    styles: {
      font: "Roboto",
      fontSize: 6.5,
      cellPadding: 1.5,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.1,
    },
    headStyles: { font: "Roboto", fontStyle: "bold", fillColor: [15, 23, 42], textColor: 255 },
    columnStyles: { 0: { fontStyle: "bold", fillColor: [248, 250, 252] } },
  });

  const finalY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 6;
  doc.setFillColor(255, 251, 235);
  doc.rect(14, finalY, 269, 8, "F");
  doc.setFont("Roboto", "normal");
  doc.setFontSize(8);
  doc.setTextColor(120, 53, 15);
  doc.text(SABIT_HATIRLATICI[alan], 17, finalY + 5.5);

  const fileSuffix = programName ? programName.replace(/\s+/g, "_") : "calisma_programi";
  doc.save(`${studentName.replace(/\s+/g, "_")}_${fileSuffix}.pdf`);
}
