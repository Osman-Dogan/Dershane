"use client";

import { useState } from "react";
import { AlertTriangle, Wand2 } from "lucide-react";
import { FIELD_LABELS, type FieldKey } from "@/lib/import-templates";
import type { RawTable } from "@/lib/generic-table";

const FIELD_OPTIONS: FieldKey[] = ["ignore", "schoolNo", "name", "turkce", "matematik", "sosyal", "fen"];

function guessMapping(headers: string[]): FieldKey[] {
  return headers.map((h) => {
    const n = h.toLocaleLowerCase("tr").replace(/[\s._-]/g, "");
    if (/(öğrenci|ogrenci|okul)?no$|^numara$/.test(n)) return "schoolNo";
    if (/adsoyad|^ad$|isim|öğrenci|ogrenci/.test(n)) return "name";
    if (/türkçe|turkce/.test(n)) return "turkce";
    if (/matemat/.test(n)) return "matematik";
    if (/sosyal/.test(n)) return "sosyal";
    if (/^fen/.test(n)) return "fen";
    return "ignore";
  });
}

interface ColumnMappingWizardProps {
  fileName: string;
  table: RawTable;
  onCancel: () => void;
  onConfirm: (mapping: FieldKey[]) => void;
}

export default function ColumnMappingWizard({ fileName, table, onCancel, onConfirm }: ColumnMappingWizardProps) {
  const [mapping, setMapping] = useState<FieldKey[]>(() => guessMapping(table.headers));
  const [error, setError] = useState("");

  function setColumn(index: number, value: FieldKey) {
    setMapping((prev) => prev.map((v, i) => (i === index ? value : v)));
  }

  function handleConfirm() {
    if (!mapping.includes("name")) {
      setError("En az bir sütunu \"Ad Soyad\" olarak eşleştirmelisiniz.");
      return;
    }
    const usedKeys = mapping.filter((m) => m !== "ignore");
    const duplicates = usedKeys.filter((k, i) => usedKeys.indexOf(k) !== i);
    if (duplicates.length > 0) {
      setError(`Aynı alan birden fazla sütuna atanamaz: ${FIELD_LABELS[duplicates[0]]}`);
      return;
    }
    setError("");
    onConfirm(mapping);
  }

  const previewRows = table.rows.slice(0, 5);

  return (
    <div className="border-2 border-amber-400 bg-amber-50/40 p-4 space-y-3">
      <div className="flex items-center gap-2 border-b border-amber-200 pb-2">
        <Wand2 className="w-4 h-4 text-amber-700" />
        <h2 className="text-xs font-bold uppercase tracking-wider text-amber-800">Sütun Eşleştirme Gerekiyor</h2>
      </div>
      <p className="text-[11px] text-slate-600">
        <strong>{fileName}</strong> tanınan bir şablona uymuyor. Aşağıdaki sütunların hangi alana karşılık geldiğini
        seçin — bu eşleştirme kaydedilir ve aynı kaynaktan gelecek dosyalarda bir daha sorulmaz.
      </p>

      <div className="border border-slate-200 bg-white overflow-x-auto">
        <table className="text-left text-xs min-w-full">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200">
              {table.headers.map((h, i) => (
                <th key={i} className="p-2 font-mono text-slate-500 uppercase whitespace-nowrap">
                  {h || `Sütun ${i + 1}`}
                </th>
              ))}
            </tr>
            <tr className="border-b border-slate-200 bg-slate-50/60">
              {table.headers.map((_, i) => (
                <th key={i} className="p-1.5">
                  <select
                    value={mapping[i]}
                    onChange={(e) => setColumn(i, e.target.value as FieldKey)}
                    className="w-full border border-slate-300 bg-white p-1 text-[11px] font-medium focus:outline-none focus:border-slate-900"
                  >
                    {FIELD_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>{FIELD_LABELS[opt]}</option>
                    ))}
                  </select>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {previewRows.map((row, ri) => (
              <tr key={ri}>
                {table.headers.map((_, ci) => (
                  <td key={ci} className="p-2 text-slate-600 whitespace-nowrap">{row[ci] ?? ""}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {error && (
        <div className="flex items-center gap-2 text-xs text-red-700 bg-red-50 border border-red-200 p-2">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <div className="flex justify-end gap-2 pt-1">
        <button onClick={onCancel} className="px-3 py-1.5 border border-slate-300 bg-white text-slate-600 hover:bg-slate-50 font-medium text-xs">
          İptal
        </button>
        <button onClick={handleConfirm} className="px-3 py-1.5 bg-slate-900 text-white hover:bg-slate-800 font-medium text-xs">
          Eşleştirmeyi Kaydet ve Devam Et
        </button>
      </div>
    </div>
  );
}
