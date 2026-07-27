export interface ClassInfo {
  id: string;
  name: string;
}

export type StudentAlan = "Sayısal" | "Eşit Ağırlık" | "Sözel";

export interface Student {
  id: string;
  name: string;
  classId: string;
  schoolNo: string;
  tc: string;
  tel: string;
  veli: string;
  veliTel: string;
  email: string;
  address: string;
  alan?: StudentAlan;
  hasAccount: boolean; // auth_user_id doluysa true — öğrenci panelinde giriş yapabilir
}

export type ExamType = "TYT" | "AYT";

export interface Exam {
  id: string;
  name: string;
  date: string; // ISO: 2026-07-12
  type: ExamType;
  classIds: string[];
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
  examId: string;
  studentId: string;
}

export interface Homework {
  id: string;
  title: string;
  lesson: string;
  class: string;
  dueDate: string;
  type: "class" | "student";
  studentIds: string[];
  progress: Record<string, boolean>;
  desc?: string;
  createdBy?: string; // oluşturan kullanıcının (profiles.id) id'si — RBAC "kendi kaydı" filtresi için
}

export interface UploadRow extends ExamScores {
  schoolNo: string;
  name: string;
}

export interface MatchedRow extends ExamScores {
  studentId: string;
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
  id: string;
  studentId: string;
  lesson: string;
  examType: string; // "1. Yazılı", "Sözlü", "Proje", ...
  date: string; // ISO: 2026-07-12
  score: number; // 0-100
  desc?: string;
  createdBy?: string; // oluşturan kullanıcının (profiles.id) id'si — RBAC "kendi kaydı" filtresi için
}
