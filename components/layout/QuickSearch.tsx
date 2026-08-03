"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BookOpen,
  CalendarClock,
  CheckSquare,
  GraduationCap,
  Search,
  UserCircle,
  Users,
} from "lucide-react";
import { className, getAllExams, getClasses, getStudents } from "@/lib/data";
import { getEtutler, type Etut } from "@/lib/etut";
import { getHomeworks } from "@/lib/homeworks";
import { getWrittenExams } from "@/lib/written-exams";
import { getTeachers, type Teacher } from "@/lib/teachers";
import { getSession } from "@/lib/session";
import {
  getAccess,
  getScopedClassIds,
  getScopedStudentIds,
  isOwnRecord,
  type AccessLevel,
  type FeatureKey,
} from "@/lib/permissions";
import type { ClassInfo, Exam, Homework, Student, WrittenExam } from "@/lib/types";

interface ResultItem {
  id: string;
  group: string;
  icon: typeof Search;
  title: string;
  subtitle: string;
  onSelect: () => void;
}

interface SearchData {
  userId: string | null;
  levels: Record<FeatureKey, AccessLevel>;
  scopedClassIds: Set<string>;
  scopedStudentIds: Set<string>;
  myBranch: string;
  students: Student[];
  classes: ClassInfo[];
  exams: Exam[];
  teachers: Teacher[];
  writtenExams: WrittenExam[];
  homeworks: Homework[];
  etutler: Etut[];
}

const FEATURES: FeatureKey[] = [
  "ogrenciProfil",
  "siniflar",
  "denemeler",
  "yazililar",
  "odevler",
  "etutler",
  "ogretmenler",
];

export default function QuickSearch({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [data, setData] = useState<SearchData | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLocaleLowerCase("tr") === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActiveIndex(0);
    setTimeout(() => inputRef.current?.focus(), 10);

    async function load() {
      const session = getSession();
      const userId = session?.userId ?? null;
      const [levelsArr, scopedClassIdsArr, scopedStudentIds, students, classes, exams, teachers, writtenExams, homeworks, etutler] = await Promise.all([
        Promise.all(FEATURES.map((f) => getAccess(f))),
        getScopedClassIds(),
        getScopedStudentIds(),
        getStudents(),
        getClasses(),
        getAllExams(),
        getTeachers(),
        getWrittenExams(),
        getHomeworks(),
        getEtutler(),
      ]);
      const levels = Object.fromEntries(FEATURES.map((f, i) => [f, levelsArr[i]])) as Record<FeatureKey, AccessLevel>;
      const myBranch = teachers.find((t) => t.id === userId)?.branch ?? "";
      setData({
        userId,
        levels,
        scopedClassIds: new Set(scopedClassIdsArr),
        scopedStudentIds,
        myBranch,
        students,
        classes,
        exams,
        teachers,
        writtenExams,
        homeworks,
        etutler,
      });
    }
    load();
  }, [open]);

  function go(path: string) {
    setOpen(false);
    router.push(path);
  }

  const results = useMemo<ResultItem[]>(() => {
    const q = query.toLocaleLowerCase("tr").trim();
    if (!q || !data) return [];

    // Sonuçlar, kullanıcının yetkisi ve kapsamıyla sınırlanır (URL ile erişimi
    // engellenen veri aramada da görünmemeli).
    const { userId, levels, scopedClassIds, scopedStudentIds, myBranch, students: allStudents, classes, exams, teachers, writtenExams, homeworks, etutler } = data;
    const lvl = (f: FeatureKey) => levels[f];

    const items: ResultItem[] = [];

    const ogrenciLevel = lvl("ogrenciProfil");
    if (ogrenciLevel !== "none") {
      for (const s of allStudents) {
        if (ogrenciLevel === "own" && !scopedStudentIds.has(s.id)) continue;
        if (
          s.name.toLocaleLowerCase("tr").includes(q) ||
          s.schoolNo.toLocaleLowerCase("tr").includes(q) ||
          s.tc.includes(q)
        ) {
          items.push({
            id: `student-${s.id}`,
            group: "Öğrenciler",
            icon: UserCircle,
            title: s.name,
            subtitle: `${className(s.classId)} · No: ${s.schoolNo}`,
            onSelect: () => go(`/ogrenci/${s.id}`),
          });
        }
      }
    }

    const siniflarLevel = lvl("siniflar");
    if (siniflarLevel !== "none") {
      for (const c of classes) {
        if (siniflarLevel === "own" && !scopedClassIds.has(c.id)) continue;
        if (c.name.toLocaleLowerCase("tr").includes(q)) {
          items.push({
            id: `class-${c.id}`,
            group: "Sınıflar",
            icon: Users,
            title: c.name,
            subtitle: "Sınıf detayına git",
            onSelect: () => go(`/siniflar?class=${c.id}`),
          });
        }
      }
    }

    const denemelerLevel = lvl("denemeler");
    if (denemelerLevel !== "none") {
      for (const e of exams) {
        if (denemelerLevel === "own" && !e.classIds.some((id) => scopedClassIds.has(id))) continue;
        if (e.name.toLocaleLowerCase("tr").includes(q)) {
          items.push({
            id: `exam-${e.id}`,
            group: "Denemeler",
            icon: GraduationCap,
            title: e.name,
            subtitle: `${e.type} · ${e.date}`,
            onSelect: () => go(`/sinavlar/${e.id}`),
          });
        }
      }
    }

    const yazililarLevel = lvl("yazililar");
    if (yazililarLevel !== "none") {
      for (const w of writtenExams) {
        if (
          yazililarLevel === "own" &&
          !(userId !== null && isOwnRecord(userId, w.createdBy, w.lesson === myBranch && scopedStudentIds.has(w.studentId)))
        )
          continue;
        const student = allStudents.find((s) => s.id === w.studentId);
        const label = `${student?.name ?? ""} ${w.lesson} ${w.examType}`;
        if (label.toLocaleLowerCase("tr").includes(q)) {
          items.push({
            id: `written-${w.id}`,
            group: "Yazılılar",
            icon: BookOpen,
            title: `${student?.name ?? "Öğrenci"} — ${w.lesson}`,
            subtitle: `${w.examType} · Not: ${w.score}`,
            onSelect: () => go(`/yazililar?q=${encodeURIComponent(student?.name ?? w.lesson)}`),
          });
        }
      }
    }

    const odevlerLevel = lvl("odevler");
    if (odevlerLevel !== "none") {
      for (const hw of homeworks) {
        if (
          odevlerLevel === "own" &&
          !(userId !== null && isOwnRecord(userId, hw.createdBy, hw.lesson === myBranch))
        )
          continue;
        if (`${hw.title} ${hw.lesson} ${hw.class}`.toLocaleLowerCase("tr").includes(q)) {
          items.push({
            id: `homework-${hw.id}`,
            group: "Ödevler",
            icon: CheckSquare,
            title: hw.title,
            subtitle: `${hw.lesson} · ${hw.class}`,
            onSelect: () => go(`/odevler?q=${encodeURIComponent(hw.title)}`),
          });
        }
      }
    }

    const etutlerLevel = lvl("etutler");
    if (etutlerLevel !== "none") {
      for (const et of etutler) {
        if (etutlerLevel === "own" && et.teacherId !== userId) continue;
        const label = `${et.lesson} ${et.topic}`;
        if (label.toLocaleLowerCase("tr").includes(q)) {
          items.push({
            id: `etut-${et.id}`,
            group: "Etütler",
            icon: CalendarClock,
            title: `${et.lesson} — ${et.topic}`,
            subtitle: `${et.date} · ${et.start}-${et.end}`,
            onSelect: () => go(`/etutler?q=${encodeURIComponent(et.topic || et.lesson)}`),
          });
        }
      }
    }

    if (lvl("ogretmenler") !== "none") {
      for (const t of teachers) {
        if (`${t.name} ${t.branch}`.toLocaleLowerCase("tr").includes(q)) {
          items.push({
            id: `teacher-${t.id}`,
            group: "Öğretmenler",
            icon: Users,
            title: t.name,
            subtitle: t.branch || "-",
            onSelect: () => go(`/ogretmenler`),
          });
        }
      }
    }

    return items.slice(0, 30);
  }, [query, data]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const grouped = useMemo(() => {
    const map = new Map<string, ResultItem[]>();
    for (const item of results) {
      const arr = map.get(item.group) ?? [];
      arr.push(item);
      map.set(item.group, arr);
    }
    return [...map.entries()];
  }, [results]);

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIndex((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIndex((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      const item = results[activeIndex];
      if (item) item.onSelect();
    }
  }

  return (
    <>
      {compact ? (
        <button
          onClick={() => setOpen(true)}
          title="Hızlı Arama (Ctrl K)"
          className="w-full flex items-center justify-center py-1.5 bg-background border border-border text-secondary hover:bg-slate-100 transition-colors rounded-full"
        >
          <Search className="w-3.5 h-3.5" />
        </button>
      ) : (
        <button
          onClick={() => setOpen(true)}
          className="w-full flex items-center justify-between px-2.5 py-1.5 bg-background border border-border text-xs text-secondary hover:bg-slate-100 transition-colors rounded-full"
        >
          <span className="flex items-center gap-2">
            <Search className="w-3.5 h-3.5" />
            <span>Hızlı Arama...</span>
          </span>
          <span className="bg-card border border-border text-[10px] px-1.5 py-0.5 text-secondary rounded-md">Ctrl K</span>
        </button>
      )}

      {open && (
        <div
          className="fixed inset-0 flex items-start justify-center z-50 p-4 pt-24 animate-modal-overlay"
          style={{ background: "rgba(15, 23, 42, 0.4)" }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setOpen(false);
          }}
        >
          <div className="bg-card border border-border shadow-hover w-full max-w-xl max-h-[70vh] flex flex-col animate-modal-panel rounded-2xl overflow-hidden">
            <div className="flex items-center gap-2 border-b border-border px-4 py-3">
              <Search className="w-4 h-4 text-secondary shrink-0" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={onKeyDown}
                placeholder="Öğrenci, sınıf, deneme, yazılı, ödev, etüt veya öğretmen ara..."
                className="flex-1 text-sm outline-none placeholder:text-slate-400"
              />
              <span className="text-[10px] text-secondary border border-border px-1.5 py-0.5 font-mono rounded-md">ESC</span>
            </div>

            <div className="overflow-y-auto flex-1">
              {query.trim() === "" && (
                <p className="text-xs text-secondary p-4 text-center">
                  Aramaya başlamak için yazın — öğrenci, sınıf, deneme, yazılı, ödev, etüt veya öğretmen arayabilirsiniz.
                </p>
              )}
              {query.trim() !== "" && results.length === 0 && (
                <p className="text-xs text-secondary p-4 text-center">Sonuç bulunamadı.</p>
              )}
              {grouped.map(([group, items]) => (
                <div key={group}>
                  <div className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-wider text-secondary bg-background">
                    {group}
                  </div>
                  {items.map((item) => {
                    const globalIndex = results.indexOf(item);
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        onClick={item.onSelect}
                        onMouseEnter={() => setActiveIndex(globalIndex)}
                        className={`w-full flex items-center gap-2.5 px-4 py-2.5 text-left text-xs border-b border-background ${
                          globalIndex === activeIndex ? "bg-background" : "hover:bg-background"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5 text-secondary shrink-0" />
                        <span className="flex-1 min-w-0">
                          <span className="block font-medium text-primary truncate">{item.title}</span>
                          <span className="block text-[11px] text-secondary truncate">{item.subtitle}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
