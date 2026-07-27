import { createClient } from "./supabase/client";

// Sınıf içi sıralama: supabase/migrations/0016.sql'deki student_exam_ranks()
// SECURITY DEFINER fonksiyonunu çağırır — sınıf arkadaşlarının ham puanlarına
// hiç erişmeden sadece {sıra, katılımcı sayısı, sınıf ortalaması} döner.
export interface ExamRank {
  examId: string;
  rank: number;
  participantCount: number;
  classAvg: number;
}

interface ExamRankRow {
  exam_id: string;
  rank: number;
  participant_count: number;
  class_avg: number;
}

export async function getStudentExamRanks(): Promise<ExamRank[]> {
  const supabase = createClient();
  const { data, error } = await supabase.rpc("student_exam_ranks");
  if (error || !data) return [];
  return (data as ExamRankRow[]).map((r) => ({
    examId: r.exam_id,
    rank: r.rank,
    participantCount: r.participant_count,
    classAvg: r.class_avg,
  }));
}
