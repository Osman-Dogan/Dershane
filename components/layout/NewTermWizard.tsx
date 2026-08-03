"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  CalendarPlus,
  Grid,
  PlusCircle,
  UserPlus,
  Users,
} from "lucide-react";
import Modal from "@/components/ui/Modal";
import Toast from "@/components/ui/Toast";
import { addYear, getYears, suggestNextYear } from "@/lib/academic-year";
import { getAccess } from "@/lib/permissions";
import {
  addClass,
  addStudent,
  className,
  getClasses,
  getStudents,
  ROSTER_EVENT,
  updateStudent,
} from "@/lib/data";
import type { ClassInfo, Student } from "@/lib/types";

const emptyStudentForm = { name: "", schoolNo: "", tc: "", tel: "", veli: "", veliTel: "", email: "", address: "" };

interface NewTermWizardProps {
  open: boolean;
  onClose: () => void;
}

export default function NewTermWizard({ open, onClose }: NewTermWizardProps) {
  const [tab, setTab] = useState<"transfer" | "classes">("transfer");
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [toast, setToast] = useState("");
  const [yearName, setYearName] = useState("");

  useEffect(() => {
    if (!open) return;
    async function load() {
      const [c, s] = await Promise.all([getClasses(), getStudents()]);
      setClasses(c);
      setStudents(s);
    }
    load();
    getYears().then(() => setYearName(suggestNextYear()));
    setTab("transfer");
    window.addEventListener(ROSTER_EVENT, load);
    return () => window.removeEventListener(ROSTER_EVENT, load);
  }, [open]);

  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  }

  // ===== ÖĞRENCİ AKTARIMI =====
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [targetClassById, setTargetClassById] = useState<Record<string, string>>({});

  function toggleSelect(id: string, checked: boolean) {
    setSelectedIds((prev) => (checked ? [...prev, id] : prev.filter((i) => i !== id)));
  }

  function selectAll() {
    setSelectedIds(students.map((s) => s.id));
  }

  function deselectAll() {
    setSelectedIds([]);
  }

  function targetFor(s: Student): string {
    return targetClassById[s.id] ?? s.classId;
  }

  function transferSelected() {
    if (selectedIds.length === 0) {
      alert("Lütfen en az bir öğrenci seçin.");
      return;
    }
    let moved = 0;
    for (const s of students) {
      if (!selectedIds.includes(s.id)) continue;
      const target = targetFor(s);
      if (target !== s.classId) {
        updateStudent(s.id, { classId: target });
        moved += 1;
      }
    }
    setSelectedIds([]);
    setTargetClassById({});
    if (moved === 0) {
      showToast("Seçili öğrenciler için yeni bir sınıf belirtmediniz.");
    } else {
      showToast(`${moved} öğrenci yeni sınıflara aktarıldı ✓`);
    }
  }

  // ===== Yeni Öğrenci Ekle =====
  const [newStudentOpen, setNewStudentOpen] = useState(false);
  const [studentForm, setStudentForm] = useState(emptyStudentForm);
  const [newStudentClassId, setNewStudentClassId] = useState("");

  function openNewStudent() {
    setStudentForm(emptyStudentForm);
    setNewStudentClassId("");
    setNewStudentOpen(true);
  }

  function submitNewStudent(e: React.FormEvent) {
    e.preventDefault();
    const f = studentForm;
    if (!f.name.trim() || !f.schoolNo.trim() || !f.tc.trim() || !f.tel.trim() || !f.veli.trim() || !f.veliTel.trim() || !newStudentClassId) {
      alert("Lütfen tüm zorunlu alanları ve sınıfı doldurun.");
      return;
    }
    addStudent({
      name: f.name.trim(),
      classId: newStudentClassId,
      schoolNo: f.schoolNo.trim(),
      tc: f.tc.trim(),
      tel: f.tel.trim(),
      veli: f.veli.trim(),
      veliTel: f.veliTel.trim(),
      email: f.email.trim() || "-",
      address: f.address.trim() || "-",
    });
    setNewStudentOpen(false);
    showToast(`${f.name.trim()} → ${className(newStudentClassId)} sınıfına eklendi ✓`);
  }

  // ===== SINIF YÖNETİMİ =====
  const [newClassName, setNewClassName] = useState("");
  const [dragOverClassId, setDragOverClassId] = useState<string | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);

  function submitNewClass(e: React.FormEvent) {
    e.preventDefault();
    const name = newClassName.trim();
    if (!name) return;
    if (classes.some((c) => c.name === name)) {
      alert("Bu isimde bir sınıf zaten mevcut.");
      return;
    }
    addClass(name);
    setNewClassName("");
    showToast(`"${name}" sınıfı eklendi ✓`);
  }

  const classGroups = useMemo(() => {
    return classes
      .map((c) => ({ cls: c, students: students.filter((s) => s.classId === c.id) }))
      .sort((a, b) => a.cls.name.localeCompare(b.cls.name, "tr"));
  }, [classes, students]);

  function handleDrop(targetClassId: string) {
    setDragOverClassId(null);
    if (draggingId === null) return;
    const student = students.find((s) => s.id === draggingId);
    if (student && student.classId !== targetClassId) {
      updateStudent(student.id, { classId: targetClassId });
      showToast(`${student.name} → ${className(targetClassId)} sınıfına taşındı ✓`);
    }
    setDraggingId(null);
  }

  // ===== YENİ DÖNEMİ BAŞLAT =====
  async function startNewTerm() {
    // Emniyet kemeri: buton zaten sadece yetkili kullanıcıya gösteriliyor,
    // yine de submit anında yetki doğrulanır.
    if ((await getAccess("yeniDonem")) !== "full") {
      alert("Yeni dönem başlatma yetkiniz yok.");
      return;
    }
    const y = yearName.trim();
    if (!/^\d{4}-\d{4}$/.test(y)) {
      alert("Lütfen eğitim yılını 2027-2028 formatında girin.");
      return;
    }
    await addYear(y);
    onClose();
  }

  const inputCls = "w-full bg-card border border-border p-2.5 rounded-xl focus:outline-none focus:border-teal text-xs transition-colors";
  const labelCls = "block text-[11px] font-semibold text-secondary mb-1 uppercase tracking-wide";

  return (
    <Modal open={open} onClose={onClose} title="Yeni Dönem Başlat" icon={CalendarPlus} maxWidth="max-w-4xl">
      <div className="space-y-4">
        <p className="text-xs text-secondary -mt-1">
          Öğrencileri yeni sınıflara aktarın, gerekirse yeni sınıflar/öğrenciler ekleyin — sonra en altta yeni
          eğitim yılını başlatın. Önceki yılın tüm kayıtları (denemeler, yazılılar, ödevler, etütler) silinmeden
          korunur; yeni yıl bunlardan bağımsız, boş bir kayıt setiyle başlar.
        </p>

        <div className="flex gap-4 text-xs border-b border-border">
          <button
            onClick={() => setTab("transfer")}
            className={`pb-2 px-1 font-semibold border-b-2 ${tab === "transfer" ? "text-primary border-teal" : "text-secondary border-transparent hover:text-primary"}`}
          >
            Öğrenci Aktarımı
          </button>
          <button
            onClick={() => setTab("classes")}
            className={`pb-2 px-1 font-semibold border-b-2 ${tab === "classes" ? "text-primary border-teal" : "text-secondary border-transparent hover:text-primary"}`}
          >
            Sınıf Yönetimi
          </button>
        </div>

        <div className="max-h-[50vh] overflow-y-auto space-y-4 pr-1">
          {tab === "transfer" && (
            <div className="space-y-4">
              <div className="border border-border rounded-2xl p-4">
                <div className="flex items-center justify-between border-b border-border pb-3 mb-3">
                  <div className="flex items-center gap-2 text-xs">
                    <Users className="w-4 h-4 text-primary" />
                    <span className="text-sm font-semibold text-primary">Öğrenciler</span>
                    <span className="text-[10px] text-stone">{students.length} öğrenci</span>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={selectAll} className="text-[10px] text-secondary hover:text-primary underline">Tümünü Seç</button>
                    <button onClick={deselectAll} className="text-[10px] text-secondary hover:text-primary underline">Tümünü Kaldır</button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-background border-y border-border text-secondary uppercase">
                        <th className="p-2 w-8">
                          <input
                            type="checkbox"
                            checked={students.length > 0 && selectedIds.length === students.length}
                            onChange={(e) => (e.target.checked ? selectAll() : deselectAll())}
                          />
                        </th>
                        <th className="p-2">ÖĞRENCİ ADI</th>
                        <th className="p-2">MEVCUT SINIF</th>
                        <th className="p-2">YENİ SINIF</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-background">
                      {students.length === 0 && (
                        <tr>
                          <td colSpan={4} className="p-4 text-center text-secondary">Kayıtlı öğrenci bulunamadı.</td>
                        </tr>
                      )}
                      {students.map((s) => (
                        <tr key={s.id} className="hover:bg-background">
                          <td className="p-2">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(s.id)}
                              onChange={(e) => toggleSelect(s.id, e.target.checked)}
                            />
                          </td>
                          <td className="p-2 font-medium text-primary">{s.name}</td>
                          <td className="p-2 text-secondary">{className(s.classId)}</td>
                          <td className="p-2">
                            <select
                              value={targetFor(s)}
                              onChange={(e) =>
                                setTargetClassById((prev) => ({ ...prev, [s.id]: e.target.value }))
                              }
                              className="border border-border bg-card text-xs px-2 py-1 rounded-full focus:outline-none focus:border-teal transition-colors"
                            >
                              {classes.map((c) => (
                                <option key={c.id} value={c.id}>{c.name}</option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-background mt-3">
                  <span className="text-[10px] text-secondary">Seçili: {selectedIds.length} öğrenci</span>
                  <button
                    onClick={transferSelected}
                    className="px-4 py-2 bg-olive text-white hover:bg-opacity-90 text-xs font-semibold flex items-center gap-1.5 rounded-full transition-colors"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                    <span>Seçili Öğrencileri Aktar</span>
                  </button>
                </div>
              </div>

              <div className="border border-border rounded-2xl p-4">
                <div className="flex items-center gap-2 border-b border-border pb-3 mb-3 text-xs">
                  <UserPlus className="w-4 h-4 text-primary" />
                  <span className="text-sm font-semibold text-primary">Yeni Öğrenci Ekle</span>
                </div>
                <button onClick={openNewStudent} className="px-4 py-2 bg-primary text-white hover:bg-opacity-90 text-xs font-medium flex items-center gap-1.5 rounded-full transition-colors">
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Yeni Öğrenci Ekle</span>
                </button>
              </div>
            </div>
          )}

          {tab === "classes" && (
            <div className="space-y-4">
              <div className="border border-border rounded-2xl p-4">
                <div className="flex items-center gap-2 border-b border-border pb-3 mb-3 text-xs">
                  <PlusCircle className="w-4 h-4 text-primary" />
                  <span className="text-sm font-semibold text-primary">Yeni Sınıf Ekle</span>
                </div>
                <form onSubmit={submitNewClass} className="flex gap-3 text-xs items-end">
                  <div className="flex-1">
                    <label className={labelCls}>Sınıf Adı *</label>
                    <input
                      type="text"
                      value={newClassName}
                      onChange={(e) => setNewClassName(e.target.value)}
                      required
                      placeholder="Örn: 13-A veya Hazırlık"
                      className={inputCls}
                    />
                  </div>
                  <button type="submit" className="px-4 py-2 bg-primary text-white hover:bg-opacity-90 text-xs font-medium rounded-full transition-colors">Sınıf Ekle</button>
                </form>
              </div>

              <div className="border border-border rounded-2xl p-4">
                <div className="flex items-center gap-2 border-b border-border pb-3 mb-3 text-xs">
                  <Grid className="w-4 h-4 text-primary" />
                  <span className="text-sm font-semibold text-primary">Sınıflar ve Öğrenciler (Sürükle-Bırak ile Taşı)</span>
                  <span className="text-[10px] text-stone">{students.length} öğrenci</span>
                </div>

                {classGroups.length === 0 ? (
                  <p className="text-xs text-stone">Henüz sınıf yok.</p>
                ) : (
                  <div className="space-y-3">
                    {classGroups.map(({ cls, students: classStudents }) => (
                      <div
                        key={cls.id}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setDragOverClassId(cls.id);
                        }}
                        onDragLeave={() => setDragOverClassId((cur) => (cur === cls.id ? null : cur))}
                        onDrop={(e) => {
                          e.preventDefault();
                          handleDrop(cls.id);
                        }}
                        className={`border-l-4 rounded-xl pl-3 py-2 transition-colors ${dragOverClassId === cls.id ? "border-l-teal bg-sage/30" : "border-l-teal"}`}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-bold text-primary text-sm">{cls.name}</span>
                          <span className="text-stone text-xs">({classStudents.length} öğrenci)</span>
                        </div>
                        <div className={`min-h-[40px] p-1 rounded-lg border-2 border-dashed ${dragOverClassId === cls.id ? "border-teal" : "border-transparent"}`}>
                          {classStudents.length === 0 && (
                            <span className="text-[11px] text-stone italic">Öğrenci yok — buraya sürükleyip bırakabilirsiniz.</span>
                          )}
                          {classStudents.map((s) => (
                            <span
                              key={s.id}
                              draggable
                              onDragStart={() => setDraggingId(s.id)}
                              onDragEnd={() => setDraggingId(null)}
                              className={`inline-block bg-background border border-border px-2.5 py-1 rounded-full text-[11px] m-1 cursor-grab active:cursor-grabbing select-none ${
                                draggingId === s.id ? "opacity-40" : ""
                              }`}
                            >
                              {s.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="border-t border-border pt-3 flex items-end justify-between gap-3">
          <div>
            <label className={labelCls}>Yeni Eğitim Yılı *</label>
            <input
              value={yearName}
              onChange={(e) => setYearName(e.target.value)}
              placeholder="2027-2028"
              className="border border-border px-3 py-2 rounded-full text-xs focus:outline-none focus:border-teal transition-colors w-40"
            />
          </div>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 border border-border text-secondary hover:bg-background font-medium text-xs rounded-full transition-colors">İptal</button>
            <button onClick={startNewTerm} className="px-4 py-2 bg-olive text-white hover:bg-opacity-90 font-semibold text-xs flex items-center gap-1.5 rounded-full transition-colors">
              <CalendarPlus className="w-3.5 h-3.5" />
              <span>Yeni Dönemi Başlat</span>
            </button>
          </div>
        </div>
      </div>

      {/* Yeni Öğrenci Modal */}
      <Modal open={newStudentOpen} onClose={() => setNewStudentOpen(false)} title="Yeni Öğrenci Bilgileri" icon={UserPlus} maxWidth="max-w-lg">
        <form onSubmit={submitNewStudent} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Ad Soyad *</label>
              <input type="text" value={studentForm.name} onChange={(e) => setStudentForm((f) => ({ ...f, name: e.target.value }))} required placeholder="Ali Yılmaz" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Okul No *</label>
              <input type="text" value={studentForm.schoolNo} onChange={(e) => setStudentForm((f) => ({ ...f, schoolNo: e.target.value }))} required placeholder="1056" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>TC Kimlik *</label>
              <input type="text" value={studentForm.tc} onChange={(e) => setStudentForm((f) => ({ ...f, tc: e.target.value }))} required placeholder="11 haneli" pattern="[0-9]{11}" maxLength={11} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Telefon *</label>
              <input type="text" value={studentForm.tel} onChange={(e) => setStudentForm((f) => ({ ...f, tel: e.target.value }))} required placeholder="0532 111 22 33" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Veli Adı *</label>
              <input type="text" value={studentForm.veli} onChange={(e) => setStudentForm((f) => ({ ...f, veli: e.target.value }))} required placeholder="Mehmet Yılmaz" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Veli Telefonu *</label>
              <input type="text" value={studentForm.veliTel} onChange={(e) => setStudentForm((f) => ({ ...f, veliTel: e.target.value }))} required placeholder="0532 111 22 33" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>E-posta</label>
              <input type="email" value={studentForm.email} onChange={(e) => setStudentForm((f) => ({ ...f, email: e.target.value }))} placeholder="ornek@mail.com" className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Adres</label>
              <input type="text" value={studentForm.address} onChange={(e) => setStudentForm((f) => ({ ...f, address: e.target.value }))} placeholder="Çankaya/Ankara" className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Sınıf *</label>
            <select value={newStudentClassId} onChange={(e) => setNewStudentClassId(e.target.value)} required className={inputCls}>
              <option value="">Seçin</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-3 border-t border-border">
            <button type="button" onClick={() => setNewStudentOpen(false)} className="px-4 py-2 border border-border text-secondary hover:bg-background font-medium rounded-full transition-colors">İptal</button>
            <button type="submit" className="px-4 py-2 bg-olive text-white hover:bg-opacity-90 font-medium rounded-full transition-colors">Ekle</button>
          </div>
        </form>
      </Modal>

      <Toast message={toast} />
    </Modal>
  );
}
