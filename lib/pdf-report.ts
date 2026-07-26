import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { ROBOTO_REGULAR_BASE64 } from "./fonts/roboto-regular";
import { ROBOTO_BOLD_BASE64 } from "./fonts/roboto-bold";

export interface PdfReportSection {
  heading?: string;
  columns: string[];
  rows: (string | number)[][];
}

export interface PdfReportOptions {
  title: string;
  subtitle?: string;
  meta?: { label: string; value: string }[];
  sections: PdfReportSection[];
  filename: string;
}

export function registerTurkishFont(doc: jsPDF) {
  doc.addFileToVFS("Roboto-Regular.ttf", ROBOTO_REGULAR_BASE64);
  doc.addFont("Roboto-Regular.ttf", "Roboto", "normal");
  doc.addFileToVFS("Roboto-Bold.ttf", ROBOTO_BOLD_BASE64);
  doc.addFont("Roboto-Bold.ttf", "Roboto", "bold");
  doc.setFont("Roboto", "normal");
}

export function downloadPdfReport({ title, subtitle, meta, sections, filename }: PdfReportOptions) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  registerTurkishFont(doc);

  const marginX = 40;
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = 50;

  doc.setFont("Roboto", "bold");
  doc.setFontSize(16);
  doc.setTextColor(15, 23, 42);
  doc.text(title, marginX, y);
  y += 8;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(1.2);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 20;

  if (subtitle) {
    doc.setFont("Roboto", "normal");
    doc.setFontSize(10);
    doc.setTextColor(100, 116, 139);
    doc.text(subtitle, marginX, y);
    y += 16;
  }

  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text(`Oluşturulma tarihi: ${new Date().toLocaleString("tr-TR")}`, marginX, y);
  y += 16;

  if (meta && meta.length > 0) {
    const colWidth = (pageWidth - marginX * 2) / meta.length;
    meta.forEach((m, i) => {
      const x = marginX + i * colWidth;
      doc.setFont("Roboto", "normal");
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(m.label.toLocaleUpperCase("tr"), x, y);
      doc.setFont("Roboto", "bold");
      doc.setFontSize(12);
      doc.setTextColor(15, 23, 42);
      doc.text(m.value, x, y + 15);
    });
    y += 32;
  }

  for (const section of sections) {
    if (section.heading) {
      doc.setFont("Roboto", "bold");
      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text(section.heading, marginX, y);
      y += 14;
    }

    autoTable(doc, {
      startY: y,
      head: [section.columns],
      body: section.rows,
      styles: {
        font: "Roboto",
        fontSize: 9,
        cellPadding: 6,
        textColor: [30, 41, 59],
        lineColor: [226, 232, 240],
        lineWidth: 0.5,
      },
      headStyles: {
        font: "Roboto",
        fontStyle: "bold",
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontSize: 9,
      },
      alternateRowStyles: { fillColor: [248, 250, 252] },
      margin: { left: marginX, right: marginX },
      didDrawPage: () => {
        const pageCount = doc.getNumberOfPages();
        const current = doc.getCurrentPageInfo().pageNumber;
        doc.setFont("Roboto", "normal");
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184);
        doc.text(
          `Dershane Rehberlik & Takip Sistemi — Sayfa ${current}/${pageCount}`,
          marginX,
          doc.internal.pageSize.getHeight() - 20
        );
      },
    });

    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 24;
  }

  doc.save(filename);
}
