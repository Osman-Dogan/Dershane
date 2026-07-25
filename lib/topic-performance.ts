// Öğrenci profili ve konu detay sayfalarının paylaştığı ders/konu bazlı başarı verisi.
// Bu proje gerçek konu bazlı (topic-level) sonuç yüklemesi desteklemediği için bu veriler
// sabit/örnek veridir — ancak sınav geçmişi gerçek deneme kayıtlarına (data/exams.json)
// bağlıdır, bu da belirli bir denemenin "karnesini" üretmeyi mümkün kılar (bkz. getKarneForExam).

export interface SubjectTopic {
  name: string;
  pct: number;
}

export interface SubjectSuccess {
  ders: string;
  pct: number;
  detail: string;
  bar: string;
  topics: SubjectTopic[];
}

export const SUBJECT_SUCCESS: SubjectSuccess[] = [
  {
    ders: "Matematik",
    pct: 78,
    detail: "%78 Başarı (31.25 Net)",
    bar: "#0f172a",
    topics: [
      { name: "Olasılık", pct: 40 },
      { name: "Trigonometri 2", pct: 42 },
      { name: "İntegral", pct: 74 },
      { name: "Türev", pct: 83 },
      { name: "Fonksiyonlar", pct: 87 },
    ],
  },
  {
    ders: "Fizik",
    pct: 42,
    detail: "%42 Başarı (5.75 Net)",
    bar: "#dc2626",
    topics: [
      { name: "Elektromanyetik Dalgalar", pct: 28 },
      { name: "Optik", pct: 67 },
      { name: "Kuvvet ve Hareket", pct: 75 },
    ],
  },
  {
    ders: "Türkçe",
    pct: 85,
    detail: "%85 Başarı (34.0 Net)",
    bar: "#0f172a",
    topics: [
      { name: "Dil Bilgisi", pct: 79 },
      { name: "Cümlede Anlam", pct: 84 },
      { name: "Paragraf", pct: 90 },
    ],
  },
];

export function topicPillClass(pct: number): string {
  if (pct < 50) return "bg-red-50 text-red-700 border-red-200 hover:bg-red-100";
  if (pct < 70) return "bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100";
  return "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100";
}

export interface TopicHistoryRow {
  examId: number;
  soru: number;
  dogru: number;
  yanlis: number;
  bos: number;
  basari: number;
}

export interface TopicDetail {
  ders: string;
  successPct: number;
  totalQuestion: number;
  dogru: number;
  yanlis: number;
  bos: number;
  trendPct: number;
  classAvg: number;
  resources: { icon: "book" | "clock" | "video"; title: string; desc: string }[];
  history: TopicHistoryRow[];
}

// Belirli bir konu için, verilen sınavlardaki başarı yüzdelerinden (perExamPct)
// tutarlı bir soru/doğru/yanlış/boş dağılımı ve önerileri türeten yardımcı.
function buildTopic(
  ders: string,
  examIds: number[],
  perExamPct: number[],
  opts: { totalQuestion: number; resourceNote: string }
): TopicDetail {
  const history: TopicHistoryRow[] = examIds.map((examId, i) => {
    const soru = Math.max(3, Math.round(opts.totalQuestion / examIds.length));
    const dogru = Math.round((soru * perExamPct[i]) / 100);
    const kalan = soru - dogru;
    const yanlis = Math.round(kalan * 0.65);
    const bos = kalan - yanlis;
    return { examId, soru, dogru, yanlis, bos, basari: perExamPct[i] };
  });

  const totalQuestion = history.reduce((a, h) => a + h.soru, 0);
  const dogru = history.reduce((a, h) => a + h.dogru, 0);
  const yanlis = history.reduce((a, h) => a + h.yanlis, 0);
  const bos = history.reduce((a, h) => a + h.bos, 0);
  const successPct = Math.round((dogru / totalQuestion) * 100);
  const trendPct = perExamPct[perExamPct.length - 1] - perExamPct[0];
  const classAvg = successPct < 70 ? Math.min(95, successPct + 15) : Math.max(10, successPct - 8);

  const resources: TopicDetail["resources"] =
    successPct < 70
      ? [
          { icon: "book", title: "Kaynak Önerisi", desc: `${opts.resourceNote} fasikülü tekrar edilmeli` },
          { icon: "clock", title: "Etüt Planı", desc: "Haftada 2 saat ek çalışma önerilir" },
          { icon: "video", title: "Video Ders", desc: `${opts.resourceNote} konu anlatımı izlenmeli` },
        ]
      : [
          { icon: "book", title: "Kaynak Önerisi", desc: "Mevcut seviye korunmalı, ileri seviye sorular çözülebilir" },
          { icon: "video", title: "Video Ders", desc: "Sınav taktikleri ve zaman yönetimi videoları izlenebilir" },
        ];

  return { ders, successPct, totalQuestion, dogru, yanlis, bos, trendPct, classAvg, resources, history };
}

// 5 gerçek deneme kaydı (data/exams.json) — sınavlar en yeniden en eskiye sıralı: [1,2,3,4,5]
export const TOPIC_DATA: Record<string, TopicDetail> = {
  "Olasılık": buildTopic("Matematik", [1, 2, 3, 4, 5], [40, 25, 60, 17, 60], {
    totalQuestion: 25,
    resourceNote: "Olasılık",
  }),
  "Trigonometri 2": buildTopic("Matematik", [1, 2, 3, 4], [40, 55, 40, 25], {
    totalQuestion: 20,
    resourceNote: "Trigonometri",
  }),
  "Fonksiyonlar": buildTopic("Matematik", [1, 2, 3, 4, 5], [85, 90, 82, 92, 88], {
    totalQuestion: 20,
    resourceNote: "Fonksiyonlar",
  }),
  "Türev": buildTopic("Matematik", [1, 2, 3, 4, 5], [78, 85, 80, 88, 82], {
    totalQuestion: 18,
    resourceNote: "Türev",
  }),
  "İntegral": buildTopic("Matematik", [1, 2, 3, 4], [70, 78, 72, 75], {
    totalQuestion: 16,
    resourceNote: "İntegral",
  }),
  "Elektromanyetik Dalgalar": buildTopic("Fizik", [1, 2, 3, 4], [20, 25, 40, 15], {
    totalQuestion: 18,
    resourceNote: "Elektromanyetik dalgalar",
  }),
  "Kuvvet ve Hareket": buildTopic("Fizik", [1, 2, 3, 4, 5], [70, 78, 72, 80, 75], {
    totalQuestion: 18,
    resourceNote: "Kuvvet ve Hareket",
  }),
  "Optik": buildTopic("Fizik", [1, 2, 3, 4], [62, 70, 65, 72], {
    totalQuestion: 14,
    resourceNote: "Optik",
  }),
  "Paragraf": buildTopic("Türkçe", [1, 2, 3, 4, 5], [88, 92, 87, 93, 90], {
    totalQuestion: 24,
    resourceNote: "Paragraf",
  }),
  "Cümlede Anlam": buildTopic("Türkçe", [1, 2, 3, 4, 5], [82, 85, 80, 88, 85], {
    totalQuestion: 20,
    resourceNote: "Cümlede Anlam",
  }),
  "Dil Bilgisi": buildTopic("Türkçe", [1, 2, 3, 4], [76, 80, 78, 82], {
    totalQuestion: 16,
    resourceNote: "Dil Bilgisi",
  }),
};

export interface KarneRow {
  ders: string;
  konu: string;
  basari: number;
  durum: "İyi" | "Orta" | "Zayıf";
}

function durumFor(basari: number): KarneRow["durum"] {
  if (basari >= 70) return "İyi";
  if (basari >= 50) return "Orta";
  return "Zayıf";
}

// Belirli bir deneme için, o denemede konu bazlı (topic-level) sonucu bulunan
// tüm ders/konu satırlarını döner. Hiçbiri yoksa null — "karne yüklenmemiş" demektir.
export function getKarneForExam(examId: string): KarneRow[] | null {
  const rows: KarneRow[] = [];
  for (const subject of SUBJECT_SUCCESS) {
    for (const t of subject.topics) {
      const topic = TOPIC_DATA[t.name];
      if (!topic) continue;
      const entry = topic.history.find((h) => String(h.examId) === examId);
      if (!entry) continue;
      rows.push({ ders: subject.ders, konu: t.name, basari: entry.basari, durum: durumFor(entry.basari) });
    }
  }
  return rows.length > 0 ? rows : null;
}
