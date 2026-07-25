export interface ClassInfo {
  id: number;
  name: string;
}

export interface Student {
  id: number;
  name: string;
  classId: number;
  schoolNo: string;
  tc: string;
  tel: string;
  veli: string;
  veliTel: string;
  email: string;
  address: string;
}

export type ExamType = "TYT" | "AYT";

export interface Exam {
  id: number;
  name: string;
  date: string; // ISO: 2026-07-12
  type: ExamType;
  classIds: number[];
  participants?: string; // "32 / 34"
  avgNet?: number;
}

export interface ExamScores {
  turkce: number;
  matematik: number;
  sosyal: number;
  fen: number;
}

export interface ExamResult extends ExamScores {
  examId: number;
  studentId: number;
}

export interface Homework {
  id: number;
  title: string;
  lesson: string;
  class: string;
  dueDate: string;
  type: "class" | "student";
  studentIds: number[];
  progress: Record<number, boolean>;
  desc?: string;
  createdBy?: number; // oluşturan kullanıcının (lib/teachers.ts) id'si — RBAC "kendi kaydı" filtresi için
}

export interface UploadRow extends ExamScores {
  schoolNo: string;
  name: string;
}

export interface MatchedRow extends ExamScores {
  studentId: number;
  schoolNo: string;
  name: string;
  matchType: "no" | "isim" | "benzer";
}

export interface UnmatchedRow extends ExamScores {
  schoolNo: string;
  name: string;
  reason: string;
}

export interface UploadResult {
  matched: MatchedRow[];
  unmatched: UnmatchedRow[];
}

export interface WrittenExam {
  id: number;
  studentId: number;
  lesson: string;
  examType: string; // "1. Yazılı", "Sözlü", "Proje", ...
  date: string; // ISO: 2026-07-12
  score: number; // 0-100
  desc?: string;
  createdBy?: number; // oluşturan kullanıcının (lib/teachers.ts) id'si — RBAC "kendi kaydı" filtresi için
}
