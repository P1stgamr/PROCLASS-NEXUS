export const EXAM_SUPER_ADMIN_UID = "loGI3rIEZ6SJOqDIc88I2BwnrDj2";

export type ExamKind = "practice" | "model" | "daily" | "premium" | "mobile";

export const EXAM_PATHS: Record<Exclude<ExamKind, "practice">, string> = {
  model: "modelTests",
  daily: "quizSchedules",
  premium: "premiumExams",
  mobile: "mobileExams",
};

export function isExamKind(value: unknown): value is ExamKind {
  return value === "practice" || Object.hasOwn(EXAM_PATHS, String(value));
}

export interface ExamQuestion {
  id: string;
  question: string;
  options: string[];
  correct: number;
  points: number;
  explanation: string;
  topic: string;
  difficulty: string;
}

/** `correct` is zero-based, which is how the admin tools store it. */
export function normalizeQuestion(id: string, raw: any): ExamQuestion | null {
  const options: string[] = (
    Array.isArray(raw?.options)
      ? raw.options
      : [raw?.optionA, raw?.optionB, raw?.optionC, raw?.optionD]
  )
    .filter((value: unknown) => value !== undefined && value !== null && value !== "")
    .map(String);
  const question = String(raw?.question ?? raw?.q ?? "").trim();
  if (!question || options.length < 2) return null;

  const answer = raw.correct ?? raw.correctAnswer ?? raw.answer;
  if (answer === undefined || answer === null || answer === "") return null;
  let correct = Number(answer);
  if (!Number.isFinite(correct)) {
    const letter = String(answer).trim().toUpperCase();
    correct = letter.length === 1 ? "ABCD".indexOf(letter) : -1;
    if (correct < 0) correct = options.indexOf(String(answer));
  }
  if (!Number.isInteger(correct) || correct < 0 || correct >= options.length) return null;

  return {
    id,
    question,
    options,
    correct,
    points: Number(raw.points) > 0 ? Number(raw.points) : 1,
    explanation: String(raw.explanation || ""),
    topic: String(raw.topic || "General"),
    difficulty: String(raw.difficulty || "Medium"),
  };
}

export function normalizeQuestions(node: any): ExamQuestion[] {
  return Object.entries(node || {})
    .map(([id, raw]) => normalizeQuestion(id, raw))
    .filter((item): item is ExamQuestion => item !== null);
}

export function gradeAttempt(
  questions: ExamQuestion[],
  answers: Record<string, unknown>,
  negativeMarkValue: number,
) {
  let score = 0;
  let totalPossible = 0;
  let correctCount = 0;
  let wrongCount = 0;
  const review = questions.map((item) => {
    const value = answers[item.id];
    const selected =
      Number.isInteger(value) && (value as number) >= 0 && (value as number) < item.options.length
        ? (value as number)
        : -1;
    totalPossible += item.points;
    if (selected === item.correct) {
      score += item.points;
      correctCount += 1;
    } else if (selected >= 0) {
      score -= negativeMarkValue;
      wrongCount += 1;
    }
    return {
      id: item.id,
      question: item.question,
      options: item.options,
      selected,
      correct: item.correct,
      explanation: item.explanation,
    };
  });
  return {
    score: Math.round(score * 100) / 100,
    totalPossible,
    correctCount,
    wrongCount,
    unanswered: questions.length - correctCount - wrongCount,
    review,
  };
}

export const SUBJECT_LABELS: Record<string, string> = {
  bangla_1st: "বাংলা ১ম পত্র",
  bangla_2nd: "বাংলা ২য় পত্র",
  english_1st: "English 1st Paper",
  english_2nd: "English 2nd Paper",
  english: "English",
  math: "সাধারণ গণিত",
  higher_math: "উচ্চতর গণিত",
  physics: "পদার্থবিজ্ঞান",
  chemistry: "রসায়ন",
  biology: "জীববিজ্ঞান",
  general_science: "সাধারণ বিজ্ঞান",
  ict: "তথ্য ও যোগাযোগ প্রযুক্তি",
  accounting: "হিসাববিজ্ঞান",
  finance_banking: "ফিন্যান্স ও ব্যাংকিং",
  business_entrepreneurship: "ব্যবসায় উদ্যোগ",
  economics: "অর্থনীতি",
  statistics: "পরিসংখ্যান",
  history_bangladesh_world: "বাংলাদেশ ও বিশ্বপরিচয় / ইতিহাস",
  civics_citizenship: "পৌরনীতি ও নাগরিকতা",
  geography_environment: "ভূগোল ও পরিবেশ",
  sociology: "সমাজবিজ্ঞান",
  social_work: "সমাজকর্ম",
  logic: "যুক্তিবিদ্যা",
  psychology: "মনোবিজ্ঞান",
  religion_islam: "ইসলাম ও নৈতিক শিক্ষা",
  religion_hindu: "হিন্দুধর্ম ও নৈতিক শিক্ষা",
  religion_buddhism: "বৌদ্ধধর্ম ও নৈতিক শিক্ষা",
  religion_christianity: "খ্রিস্টধর্ম ও নৈতিক শিক্ষা",
  agriculture_studies: "কৃষিশিক্ষা",
  home_science: "গার্হস্থ্য বিজ্ঞান",
  career_education: "ক্যারিয়ার শিক্ষা",
  computer_science: "কম্পিউটার বিজ্ঞান",
  programming: "Programming",
  python: "Python",
  js: "JavaScript",
  cpp: "C++",
  gk: "সাধারণ জ্ঞান",
};
