import { getSession } from "./session";
import { getStudents } from "./data";
import type { Student } from "./types";

// Öğrenci panelindeki sayfaların ortak ihtiyacı: oturumdaki öğrencinin kendi
// students satırı (classId/alan gibi alanlar için). getStudents() RLS
// altında öğrenciye zaten sadece kendi satırını döner (bkz. 0016 migration),
// bu yüzden ekstra bir sorgu/endpoint gerekmiyor.
export async function getCurrentStudent(): Promise<Student | null> {
  const session = getSession();
  if (!session?.studentId) return null;
  const students = await getStudents();
  return students.find((s) => s.id === session.studentId) ?? null;
}
