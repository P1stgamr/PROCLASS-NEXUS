import { useEffect, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, Globe2, Mail, ShieldCheck } from "lucide-react";

type Language = "bn" | "en";
type PolicySection = { title: string; paragraphs: string[]; bullets?: string[] };
type PolicyCopy = {
  eyebrow: string;
  title: string;
  intro: string;
  updated: string;
  back: string;
  languageLabel: string;
  sections: PolicySection[];
  contactTitle: string;
  contactText: string;
  footer: string;
};

const PRIVACY_EMAIL = "priommozumder@gmail.com";

const policy: Record<Language, PolicyCopy> = {
  bn: {
    eyebrow: "PROCLASS NEXUS · গোপনীয়তা",
    title: "গোপনীয়তা নীতি",
    intro:
      "এই নীতিতে PROCLASS NEXUS website ও mobile app-এ বর্তমান code review-এ পাওয়া data practices সহজ ভাষায় বলা হয়েছে। যেসব বিষয় live Firebase configuration বা operational process থেকে নিশ্চিত করা যায়নি, সেগুলোকে নিশ্চিত practice হিসেবে দাবি করা হয়নি।",
    updated: "সর্বশেষ হালনাগাদ: ২৫ ডিসেম্বর ২০২৬",
    back: "মূল পেজে ফিরুন",
    languageLabel: "ভাষা",
    sections: [
      {
        title: "১. আমরা কী তথ্য পাই",
        paragraphs: [
          "অ্যাকাউন্ট তৈরি ও ব্যবহার করলে আপনার নাম, email address, account identifier, user number, profile photo এবং account role সংরক্ষিত হতে পারে। Profile setup-এ দেওয়া username, school, school Student ID, class/grade, phone number এবং profile completion-সংক্রান্ত তথ্যও ব্যবহৃত হয়।",
          "আপনি profile-এ দিলে bio, username, GitHub বা LinkedIn link এবং bKash number-ও সংরক্ষিত হতে পারে। এগুলো সব ব্যবহারকারীর জন্য বাধ্যতামূলক নয়।",
          "পড়াশোনা ও app ব্যবহার করতে গিয়ে quiz/exam-এর উত্তর ও ফলাফল, course বা contest activity, progress, XP, coins এবং streak-এর মতো তথ্য তৈরি হতে পারে।",
          "Community ব্যবহার করলে message, account identifier, display name, profile photo ও timestamp; community application বা course payment করলে সংশ্লিষ্ট application, transaction ID বা bKash number; withdrawal চাইলে নাম, amount ও bKash number সংরক্ষিত হতে পারে।",
          "AI assistant-এ পাঠানো প্রশ্ন ও conversation history প্রক্রিয়াকরণের জন্য পাঠানো হয়। Website-এর AI chat Firebase-এ সংরক্ষিত হয়; mobile app-এর AI conversation app চলাকালে memory-তে থাকে এবং code অনুযায়ী Firebase-এ chat history হিসেবে লেখা হয় না।",
          "Push notification চালু করলে Firebase Cloud Messaging-এর device token account-এর সঙ্গে সংরক্ষিত হয়। Rewarded-ad feature-এ account, ad placement, session/reference এবং watch/reward statistics-সংক্রান্ত তথ্যও ব্যবহৃত হয়।",
        ],
      },
      {
        title: "২. তথ্য কেন ব্যবহার হয়",
        paragraphs: [
          "তথ্য account তৈরি ও sign-in, profile দেখানো, শেখার অগ্রগতি ও পরীক্ষা পরিচালনা, community ও contest চালানো, payment/withdrawal request যাচাই, notifications পাঠানো, AI response তৈরি এবং reward/coin হিসাবের কাজে ব্যবহৃত হয়।",
          "Server request ও error log-এ request method, path এবং status-এর মতো technical তথ্য থাকতে পারে। Project-এর logging code authorization ও cookie header redact করে; error-detail log-এ কী থাকতে পারে এবং log কতদিন রাখা হয়, তা নির্দিষ্ট করা নেই।",
        ],
      },
      {
        title: "৩. কোথায় সংরক্ষণ ও কার সঙ্গে share হয়",
        paragraphs: [
          "Project code অনুযায়ী account Firebase Authentication-এ এবং app data Firebase Realtime Database ও Firebase Storage-এ রাখা হয়। Website-এর কিছু preference বা temporary study state browser storage-এ এবং mobile-এর exam state device storage-এ থাকতে পারে।",
          "AI request backend দিয়ে Google Gemini-তে পাঠানো হয়। Push notification Firebase Cloud Messaging ব্যবহার করে। Website-এ Google Fonts এবং Google Publisher Tag-ও load হয়; ad content বা font request-এর সব data handling code থেকে যাচাই করা যায়নি।",
          "Project-এ bKash-এর payment API/SDK পাওয়া যায়নি। কিছু payment বা withdrawal flow-তে transaction ID ও bKash number নিয়ে manual review-এর ব্যবস্থা আছে।",
        ],
      },
      {
        title: "৪. কে তথ্য দেখতে পারে",
        paragraphs: [
          "নাম, profile photo, leaderboard, community post বা chat-এর মতো কিছু তথ্য app-এর অন্য signed-in user-দের দেখানোর জন্য ব্যবহৃত হয়। নির্দিষ্ট administrative কাজের জন্য admin-দের কিছু record-এ access থাকে। কোন তথ্য কার কাছে দেখা যাবে, তা feature ও account role অনুযায়ী বদলায়।",
          "Repository-তে Firebase rules ফাইল আছে, কিন্তু সেগুলো live project-এ deploy করা হয়েছে কি না নিশ্চিত করার Firebase CLI link পাওয়া যায়নি। তাই production-এ প্রতিটি database field-এর সুনির্দিষ্ট visibility এই code review দিয়ে নিশ্চিত করা যায়নি; এখানে সব data private—এমন দাবি করা হচ্ছে না।",
        ],
      },
      {
        title: "৫. সংরক্ষণ, মুছে ফেলা ও নিয়ন্ত্রণ",
        paragraphs: [
          "Website-এর Settings অথবা mobile app-এর Profile থেকে Delete Account বেছে সাম্প্রতিক sign-in দিয়ে পরিচয় নিশ্চিত করে account মুছতে পারেন। এই প্রক্রিয়া Firebase Authentication account, UID-ভিত্তিক profile ও personal records, নিজের AI chat, exam results, notification, request এবং UID-র অধীনে রাখা Storage file মুছে দেয়। অন্যদের ব্যবহার করা shared community/course content রাখা হয়; account-এর ownership reference সরানো হয়।",
          "Website-এ user নিজের AI chat-ও আলাদাভাবে মুছতে পারে। Push notification বন্ধ করলে সংরক্ষিত device token মুছে ফেলা হয়; invalid token-ও send ব্যর্থ হলে সরানো হয়। এই code-এ সব ধরনের data-এর জন্য একক retention period নেই; কিছু shared content ও service log-এ রাখা aggregate বা technical তথ্য account deletion-এর পরও থাকতে পারে।",
          "Browser বা device-এর local storage মুছলে সেখানে থাকা কিছু preference বা temporary study state মুছে যেতে পারে।",
        ],
      },
      {
        title: "৬. শিক্ষার্থী ও অভিভাবকদের জন্য",
        paragraphs: [
          "PROCLASS NEXUS শিক্ষার্থীদের জন্য তৈরি। Code review-এ minimum age, parental-consent flow বা শিশুদের data-এর জন্য আলাদা processing rule নিশ্চিত করা যায়নি। এ বিষয়ে শিক্ষার্থী বা অভিভাবকের প্রশ্ন থাকলে নিচের privacy contact-এ লিখুন।",
        ],
      },
      {
        title: "৭. নীতির পরিবর্তন",
        paragraphs: [
          "App-এর data practice বদলালে এই পৃষ্ঠার তথ্যও হালনাগাদ করা উচিত। উপরে সর্বশেষ হালনাগাদের তারিখ দেওয়া আছে। এই নীতি কোনো আইনগত compliance বা নির্দিষ্ট security standard পূরণের দাবি করে না।",
        ],
      },
    ],
    contactTitle: "গোপনীয়তা নিয়ে প্রশ্ন?",
    contactText: "প্রশ্ন বা data-handling বিষয়ে যোগাযোগ:",
    footer: "এই পৃষ্ঠাটি বর্তমান project code audit-এর ভিত্তিতে লেখা।",
  },
  en: {
    eyebrow: "PROCLASS NEXUS · PRIVACY",
    title: "Privacy Policy",
    intro:
      "This policy describes data practices found in the current code review of the PROCLASS NEXUS website and mobile app. Practices that could not be confirmed from the live Firebase configuration or operational process are not presented as verified facts.",
    updated: "Last updated: December 25, 2026",
    back: "Back to the welcome page",
    languageLabel: "Language",
    sections: [
      {
        title: "1. Information we receive",
        paragraphs: [
          "When you create and use an account, the app may store your name, email address, account identifier, user number, profile photo, and account role. Information entered during profile setup, such as username, school, school Student ID, class/grade, phone number, and profile-completion status, may also be used.",
          "If you add them to your profile, a bio, username, GitHub or LinkedIn link, and bKash number may also be stored. These fields are not all required for every user.",
          "Using learning features can create quiz or exam answers and results, course or contest activity, progress, XP, coins, and streak information.",
          "Community use can create messages with your account identifier, display name, profile photo, and timestamp. Community applications or course payments may include application details, a transaction ID, or bKash number. Withdrawal requests may include your name, amount, and bKash number.",
          "Questions and conversation history sent to the AI assistant are processed to produce responses. Website AI chats are stored in Firebase. The mobile app keeps its AI conversation in app memory while it is open and, according to the code, does not write that chat history to Firebase.",
          "If you enable push notifications, a Firebase Cloud Messaging device token is stored with your account. The rewarded-ad feature also uses account, ad-placement, session/reference, and watch/reward-statistic information.",
        ],
      },
      {
        title: "2. Why we use information",
        paragraphs: [
          "Information is used to create accounts and sign users in, display profiles, manage learning progress and exams, operate communities and contests, review payment or withdrawal requests, send notifications, generate AI responses, and calculate rewards or coins.",
          "Server request and error logs may contain technical information such as request method, path, and status. The project logging code redacts authorization and cookie headers. The exact contents of error-detail logs and their retention period are not specified.",
        ],
      },
      {
        title: "3. Where information is stored and shared",
        paragraphs: [
          "The project code stores accounts in Firebase Authentication and app data in Firebase Realtime Database and Firebase Storage. Some website preferences or temporary study state may be kept in browser storage, and exam state may be stored on the mobile device.",
          "AI requests are sent through the backend to Google Gemini. Push notifications use Firebase Cloud Messaging. The website also loads Google Fonts and Google Publisher Tag; the code review could not verify all data handling associated with font or advertising requests.",
          "No bKash payment API or SDK was found in the project. Some payment and withdrawal flows collect transaction IDs and bKash numbers for manual review.",
        ],
      },
      {
        title: "4. Who may see information",
        paragraphs: [
          "Some information, such as names, profile photos, leaderboard entries, community posts, or chat messages, is used to be visible to other signed-in users. Administrators have access to some records for administrative tasks. Visibility depends on the feature and account role.",
          "The repository contains Firebase rules files, but no Firebase CLI link was found to confirm that those files are deployed to the live project. Therefore, this code review could not verify the exact production visibility of every database field, and this policy does not claim that all data is private.",
        ],
      },
      {
        title: "5. Retention, deletion, and controls",
        paragraphs: [
          "You can choose Delete Account from website Settings or the mobile app Profile, verify your identity with a recent sign-in, and request deletion. This process removes the Firebase Authentication account, UID-scoped profile and personal records, the user's AI chats, exam results, notifications, requests, and Storage files kept under that UID. Shared community and course content used by others is retained, with the account ownership reference removed.",
          "Users can also delete website AI chats separately. Disabling push notifications removes the stored device token; invalid tokens are also removed after a failed send. The code does not define one retention period for all data; some shared content and aggregate or technical service logs may remain after account deletion.",
          "Clearing browser or device storage may remove some preferences or temporary study state stored there.",
        ],
      },
      {
        title: "6. Students and guardians",
        paragraphs: [
          "PROCLASS NEXUS is designed for students. The code review could not confirm a minimum age, parental-consent flow, or separate processing rules for children's data. Students or guardians with questions about this can contact the privacy email below.",
        ],
      },
      {
        title: "7. Changes to this policy",
        paragraphs: [
          "If app data practices change, this page should be updated. The last-updated date appears above. This policy does not claim compliance with a law or a specific security standard.",
        ],
      },
    ],
    contactTitle: "Questions about privacy?",
    contactText: "For questions or data-handling inquiries, contact:",
    footer: "This page is based on an audit of the current project code.",
  },
};

export default function PrivacyPolicyPage() {
  const [language, setLanguage] = useState<Language>("bn");
  const copy = policy[language];

  useEffect(() => {
    const previousTitle = document.title;
    const descriptionMeta = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const previousDescription = descriptionMeta?.content;
    document.title = language === "bn"
      ? "গোপনীয়তা নীতি | PROCLASS NEXUS"
      : "Privacy Policy | PROCLASS NEXUS";
    descriptionMeta?.setAttribute(
      "content",
      language === "bn"
        ? "PROCLASS NEXUS-এ কী তথ্য ব্যবহার হয়, কোথায় রাখা হয় এবং কীভাবে নিয়ন্ত্রিত হয় তা জানুন।"
        : "Learn what information PROCLASS NEXUS uses, where it is stored, and what controls are available.",
    );

    return () => {
      document.title = previousTitle;
      if (previousDescription !== undefined) {
        descriptionMeta?.setAttribute("content", previousDescription);
      }
    };
  }, [language]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-white/10 bg-background/90">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-primary">PROCLASS NEXUS</p>
            <p className="mt-1 text-xs text-muted-foreground">{copy.eyebrow}</p>
          </div>
          <Link
            href="/onboarding"
            data-testid="link-privacy-back"
            className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline">{copy.back}</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-16 pt-8 sm:px-8 sm:pt-12">
        <section className="rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/10 via-card to-secondary/10 p-6 sm:p-10">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
            <div className="max-w-2xl">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary">
                <ShieldCheck className="h-4 w-4" />
                {copy.eyebrow}
              </div>
              <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{copy.title}</h1>
              <p className="mt-4 text-sm leading-7 text-muted-foreground sm:text-base">{copy.intro}</p>
              <p className="mt-4 text-xs font-medium text-secondary">{copy.updated}</p>
            </div>

            <div className="shrink-0">
              <p className="mb-2 text-xs font-semibold text-muted-foreground">{copy.languageLabel}</p>
              <div className="flex rounded-xl border border-white/10 bg-black/20 p-1" aria-label={copy.languageLabel}>
                <button
                  type="button"
                  data-testid="button-privacy-language-bn"
                  aria-pressed={language === "bn"}
                  onClick={() => setLanguage("bn")}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${language === "bn" ? "bg-primary text-white" : "text-muted-foreground hover:text-white"}`}
                >
                  বাংলা
                </button>
                <button
                  type="button"
                  data-testid="button-privacy-language-en"
                  aria-pressed={language === "en"}
                  onClick={() => setLanguage("en")}
                  className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${language === "en" ? "bg-primary text-white" : "text-muted-foreground hover:text-white"}`}
                >
                  English
                </button>
              </div>
            </div>
          </div>
        </section>

        <div className="mt-7 grid gap-4">
          {copy.sections.map((section, index) => (
            <section
              key={section.title}
              data-testid={`section-privacy-${index + 1}`}
              className="rounded-2xl border border-white/10 bg-card/80 p-5 sm:p-7"
            >
              <h2 className="text-lg font-bold tracking-tight sm:text-xl">{section.title}</h2>
              <div className="mt-3 space-y-3 text-sm leading-7 text-muted-foreground">
                {section.paragraphs.map((paragraph, paragraphIndex) => (
                  <p key={paragraphIndex}>{paragraph}</p>
                ))}
                {section.bullets && (
                  <ul className="list-disc space-y-2 pl-5">
                    {section.bullets.map((bullet) => <li key={bullet}>{bullet}</li>)}
                  </ul>
                )}
              </div>
            </section>
          ))}
        </div>

        <section className="mt-7 rounded-2xl border border-secondary/20 bg-secondary/5 p-5 sm:p-7">
          <div className="flex items-start gap-3">
            <div className="mt-1 rounded-xl bg-secondary/10 p-2 text-secondary">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold">{copy.contactTitle}</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{copy.contactText}</p>
              <a
                href={`mailto:${PRIVACY_EMAIL}`}
                data-testid="link-privacy-email"
                className="mt-2 inline-flex items-center gap-2 font-semibold text-secondary underline underline-offset-4"
              >
                {PRIVACY_EMAIL}
                <Globe2 className="h-4 w-4" />
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10 px-5 py-6 text-center text-xs text-muted-foreground">
        {copy.footer}
      </footer>
    </div>
  );
}
