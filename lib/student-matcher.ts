import type { MatchedRow, Student, UnmatchedRow, UploadResult, UploadRow } from "./types";

const TR_MAP: Record<string, string> = {
  ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u",
  Ç: "c", Ğ: "g", İ: "i", I: "i", Ö: "o", Ş: "s", Ü: "u",
};

export function normalizeName(name: string): string {
  return name
    .split("")
    .map((ch) => TR_MAP[ch] ?? ch)
    .join("")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[n];
}

// Genel amaçlı isim eşleştirme yardımcısı — karne dosyalarını, öğrenci
// listesini veya deneme sonucu satırlarını isme göre eşlemek için kullanılır.
export function matchByName<T>(name: string, candidates: T[], getName: (t: T) => string): T | undefined {
  const target = normalizeName(name);
  const exact = candidates.find((c) => normalizeName(getName(c)) === target);
  if (exact) return exact;

  let best: T | undefined;
  let bestDist = 3;
  for (const c of candidates) {
    const dist = levenshtein(normalizeName(getName(c)), target);
    if (dist < bestDist) {
      bestDist = dist;
      best = c;
    }
  }
  return best;
}

export function matchStudents(rows: UploadRow[], students: Student[], classIds?: number[]): UploadResult {
  const pool = classIds && classIds.length > 0 ? students.filter((s) => classIds.includes(s.classId)) : students;
  const matched: MatchedRow[] = [];
  const unmatched: UnmatchedRow[] = [];
  const usedIds = new Set<number>();

  for (const row of rows) {
    // 1) Okul numarasına göre (tüm öğrenciler içinde)
    let student = students.find((s) => row.schoolNo !== "" && s.schoolNo === row.schoolNo);
    let matchType: MatchedRow["matchType"] = "no";
    let ambiguous = false;

    // 2) İsim tam eşleşmesi (normalize edilmiş) — aynı isimde birden fazla
    // öğrenci varsa (okul no ile ayrıştırılamadıysa) hangisinin doğru olduğu
    // bilinemez; yanlış öğrenciye net atamak yerine "kayıtlı değil" listesine
    // düşürüp öğretmenin elle eşleştirmesini istiyoruz.
    if (!student && row.name) {
      const target = normalizeName(row.name);
      const candidates = pool.filter((s) => !usedIds.has(s.id) && normalizeName(s.name) === target);
      if (candidates.length === 1) {
        student = candidates[0];
        matchType = "isim";
      } else if (candidates.length > 1) {
        ambiguous = true;
      }
    }

    // 3) Benzer isim (fuzzy, Levenshtein mesafesi <= 2) — burada da en iyi
    // mesafede birden fazla aday varsa (eşitlik) belirsiz kabul edilir.
    if (!student && !ambiguous && row.name) {
      const target = normalizeName(row.name);
      let bestDist = 3;
      let bestCandidates: Student[] = [];
      for (const s of pool) {
        if (usedIds.has(s.id)) continue;
        const dist = levenshtein(normalizeName(s.name), target);
        if (dist < bestDist) {
          bestDist = dist;
          bestCandidates = [s];
        } else if (dist === bestDist) {
          bestCandidates.push(s);
        }
      }
      if (bestCandidates.length === 1) {
        student = bestCandidates[0];
        matchType = "benzer";
      } else if (bestCandidates.length > 1) {
        ambiguous = true;
      }
    }

    if (student) {
      usedIds.add(student.id);
      matched.push({
        studentId: student.id,
        schoolNo: student.schoolNo,
        name: student.name,
        matchType,
        turkce: row.turkce,
        matematik: row.matematik,
        sosyal: row.sosyal,
        fen: row.fen,
      });
    } else {
      unmatched.push({
        schoolNo: row.schoolNo || "-",
        name: row.name || "-",
        reason: ambiguous
          ? "Aynı isimde birden fazla öğrenci var — okul no ile eşleştirin"
          : "Sistemde kayıtlı değil",
        turkce: row.turkce,
        matematik: row.matematik,
        sosyal: row.sosyal,
        fen: row.fen,
      });
    }
  }

  return { matched, unmatched };
}
