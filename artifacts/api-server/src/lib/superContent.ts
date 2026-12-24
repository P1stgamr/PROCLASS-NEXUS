import { SUBJECT_LABELS } from "./examLogic";

export type FieldType = "text" | "long" | "number" | "bool" | "select" | "date" | "lines";
export interface Field {
  key: string;
  label: string;
  type: FieldType;
  options?: string[];
  required?: boolean;
}
export interface Collection {
  path: string;
  title: string;
  fields: Field[];
  canCreate: boolean;
  canDelete: boolean;
  /** Extra values written only when an item is first created. */
  defaults?: () => Record<string, unknown>;
}

const f = (key: string, label: string, type: FieldType = "text", extra: Partial<Field> = {}): Field => ({
  key,
  label,
  type,
  ...extra,
});
const title = f("title", "নাম", "text", { required: true });
const difficulty = f("difficulty", "Difficulty", "select", { options: ["Easy", "Medium", "Hard"] });
const subject = f("subject", "বিষয়", "select", { options: Object.keys(SUBJECT_LABELS), required: true });
const now = () => ({ createdAt: Date.now() });
const manage = (path: string, label: string, fields: Field[], extra: Partial<Collection> = {}): Collection => ({
  path,
  title: label,
  fields,
  canCreate: true,
  canDelete: true,
  defaults: now,
  ...extra,
});
const test = [
  title,
  f("description", "বিবরণ", "long"),
  subject,
  f("questionCount", "প্রশ্ন সংখ্যা", "number"),
  f("duration", "সময় (মিনিট)", "number"),
  f("negativeMarking", "Negative marking", "bool"),
  f("negativeMarkValue", "ভুলে কত নম্বর কাটবে", "number"),
  f("reward", "পুরস্কার coin", "number"),
];

/** What the website assumes when a value was never saved. */
export const UNSET: Record<string, Record<string, unknown>> = {
  platformSettings: {
    platformName: "ProClass Nexus",
    registrationOpen: true,
    aiEnabled: true,
    requireApprovalCommunityCourses: true,
  },
  settings: { motivationThreshold: 10000 },
  membershipPlans: { visible: true, active: true },
};

export const COLLECTIONS: Record<string, Collection> = {
  courses: manage(
    "courses",
    "Courses",
    [
      title,
      f("desc", "বিবরণ", "long"),
      f("instructor", "Instructor"),
      f("type", "ধরন", "select", { options: ["free", "premium"] }),
      f("price", "দাম (৳)", "number"),
      f("tag", "Category"),
      f("grade", "Class"),
      f("duration", "সময়কাল"),
      f("lessons", "Lesson সংখ্যা", "number"),
      f("thumbnail", "ছবির link (https)"),
    ],
    { defaults: () => ({ students: 0, rating: 5, createdAt: Date.now() }) },
  ),
  questions: manage("questionBank", "Question bank", [
    subject,
    f("question", "প্রশ্ন", "long", { required: true }),
    f("optionA", "Option ১", "text", { required: true }),
    f("optionB", "Option ২", "text", { required: true }),
    f("optionC", "Option ৩"),
    f("optionD", "Option ৪"),
    f("correct", "সঠিক option (১-৪)", "number", { required: true }),
    f("explanation", "ব্যাখ্যা", "long"),
    f("topic", "Topic"),
    difficulty,
  ]),
  modelTests: manage("modelTests", "Model test", test, {
    defaults: () => ({ mode: "test", createdAt: Date.now() }),
  }),
  quizSchedules: manage(
    "quizSchedules",
    "Daily quiz",
    [...test, f("scheduleType", "কত দিন পর পর", "select", { options: ["daily", "weekly"], required: true })],
    { defaults: () => ({ mode: "practice", createdAt: Date.now() }) },
  ),
  premiumExams: manage(
    "premiumExams",
    "Premium exam",
    [
      title,
      f("description", "বিবরণ", "long"),
      f("entryFee", "Entry fee (৳)", "number"),
      f("duration", "সময় (মিনিট)", "number"),
      f("startTime", "শুরু", "date"),
      f("endTime", "শেষ", "date"),
    ],
    { canCreate: false },
  ),
  membershipPlans: manage("membershipPlans", "Membership plan", [
    f("name", "নাম", "text", { required: true }),
    f("price", "দাম (৳)", "number"),
    f("durationDays", "মেয়াদ (দিন)", "number"),
    f("features", "সুবিধা (প্রতি লাইনে একটি)", "lines"),
    f("priority", "ক্রম", "number"),
    f("visible", "দেখা যাবে", "bool"),
    f("active", "চালু", "bool"),
  ]),
  tasks: manage(
    "tasks",
    "Task",
    [title, f("description", "বিবরণ", "long"), f("reward", "পুরস্কার", "number"), f("deadline", "শেষ সময়")],
    { defaults: () => ({ status: "active", createdAt: Date.now() }) },
  ),
  dailyMissions: manage("dailyMissions", "Daily mission", [
    title,
    f("reward", "পুরস্কার", "number"),
    f("total", "কতবার", "number"),
    f("icon", "Icon"),
  ]),
  quizzes: manage(
    "quizzes",
    "Quiz",
    [title, f("subject", "বিষয়"), difficulty, f("questions", "প্রশ্ন সংখ্যা", "number"), f("duration", "মিনিট", "number"), f("reward", "পুরস্কার", "number"), f("cat", "Category")],
    { defaults: () => ({ attempts: 0, rating: 5, createdAt: Date.now() }) },
  ),
  codingChallenges: manage(
    "codingChallenges",
    "Coding challenge",
    [title, difficulty, f("xp", "XP", "number"), f("tag", "Tag")],
    { defaults: () => ({ solved: false, createdAt: Date.now() }) },
  ),
  communities: manage(
    "communities",
    "Community",
    [
      f("name", "নাম", "text", { required: true }),
      f("description", "বিবরণ", "long"),
      f("status", "Status", "select", { options: ["active", "suspended"] }),
      f("commissionRate", "Commission %", "number"),
    ],
    { canCreate: false, canDelete: false },
  ),
  platformSettings: manage(
    "platformSettings",
    "Platform settings",
    [
      f("platformName", "Platform-এর নাম"),
      f("supportEmail", "Support email"),
      f("announcementBanner", "ঘোষণা", "long"),
      f("announcementEnabled", "ঘোষণা দেখাও", "bool"),
      f("maintenanceMode", "Maintenance mode", "bool"),
      f("registrationOpen", "নতুন registration", "bool"),
      f("aiEnabled", "AI চালু", "bool"),
      f("requireApprovalCommunityCourses", "Community course-এ অনুমোদন লাগবে", "bool"),
    ],
    { canCreate: false, canDelete: false },
  ),
  settings: manage(
    "settings",
    "Withdraw settings",
    [
      f("motivationThreshold", "Motivation threshold (coin)", "number"),
      f("cooldownActive", "Withdraw বন্ধ রাখুন", "bool"),
      f("cooldownStart", "বন্ধ শুরু", "date"),
      f("cooldownEnd", "বন্ধ শেষ", "date"),
      f("cooldownReason", "কারণ", "long"),
    ],
    { canCreate: false, canDelete: false },
  ),
};

// Dates are typed and shown in Bangladesh time.
const DHAKA_MS = 6 * 3_600_000;
export const formatDate = (ms: unknown) =>
  Number(ms) > 0 ? new Date(Number(ms) + DHAKA_MS).toISOString().slice(0, 16).replace("T", " ") : "";

export function formatValue(field: Field, value: unknown): string {
  if (field.type === "bool") return value === true ? "true" : "false";
  if (field.type === "date") return formatDate(value);
  if (field.type === "lines") return Array.isArray(value) ? value.join("\n") : "";
  return value === undefined || value === null ? "" : String(value);
}

/** Returns the stored value, or throws a message for the admin. */
export function parseValue(field: Field, raw: string): unknown {
  const value = raw.trim();
  if (!value && field.required) throw new Error(`${field.label} দিন।`);
  if (field.type === "bool") return value === "true";
  if (field.type === "lines") return value.split("\n").map((line) => line.trim()).filter(Boolean);
  if (field.type === "number") {
    if (!value) return 0;
    const number = Number(value);
    if (!Number.isFinite(number) || number < 0) throw new Error(`${field.label}-এ সঠিক সংখ্যা দিন।`);
    return number;
  }
  if (field.type === "date") {
    if (!value) return 0;
    const ms = Date.parse(`${value.replace(" ", "T")}:00+06:00`);
    if (!Number.isFinite(ms)) throw new Error(`${field.label}: 2026-12-31 18:00 এভাবে লিখুন।`);
    return ms;
  }
  if (value && field.options && !field.options.includes(value)) throw new Error(`${field.label} ঠিক নয়।`);
  return value;
}
