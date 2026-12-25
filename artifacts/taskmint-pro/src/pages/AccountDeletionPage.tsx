import { useEffect, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, ExternalLink, Mail, ShieldCheck, Trash2 } from "lucide-react";

type Language = "bn" | "en";

const copy = {
  bn: {
    eyebrow: "PROCLASS NEXUS · অ্যাকাউন্ট মুছে ফেলা",
    title: "অ্যাকাউন্ট ও তথ্য মুছে ফেলার অনুরোধ",
    intro: "আপনি নিজের account থেকে স্থায়ীভাবে account ও account-সংশ্লিষ্ট ব্যক্তিগত তথ্য মুছতে পারেন। এই কাজ ফেরানো যাবে না।",
    stepsTitle: "নিজে account মুছতে",
    steps: [
      "PROCLASS NEXUS-এ sign in করুন।",
      "Settings খুলে Delete Account নির্বাচন করুন।",
      "সাম্প্রতিক sign-in দিয়ে পরিচয় নিশ্চিত করুন এবং DELETE লিখে চূড়ান্তভাবে নিশ্চিত করুন।",
    ],
    deletedTitle: "যা মুছে যাবে",
    deleted: "Firebase Authentication account, নিজস্ব profile ও notification, AI chat, exam result, ব্যক্তিগত request, আপনার account-এর নামে রাখা upload এবং আপনার UID-যুক্ত chat/contest/course-membership entry মুছে যাবে। আপনার নামে রাখা profile, upload, thumbnail ও community-logo file-ও মুছে যাবে।",
    retainedTitle: "যা অন্যদের জন্য রাখা হতে পারে",
    retained: "অন্য সদস্যদের ব্যবহার করা community, course ও shared learning content মুছে ফেলা হবে না। আপনার account-এর ownership reference সরানো হবে; কিছু shared content-এ নামহীন instructor label থাকতে পারে।",
    unavailableTitle: "Sign in করতে পারছেন না?",
    unavailable: "যে email দিয়ে account খোলা, সেই email থেকে deletion request পাঠান। Ownership যাচাইয়ের জন্য অতিরিক্ত তথ্য চাওয়া হতে পারে। Email-এ password, OTP বা login token পাঠাবেন না।",
    emailAction: "Deletion request email লিখুন",
    loginAction: "Sign in করুন",
    privacyAction: "গোপনীয়তা নীতি",
    success: "আপনার account ও মুছে ফেলার আওতায় থাকা তথ্য মুছে ফেলা হয়েছে।",
    back: "ফিরে যান",
    language: "ভাষা",
  },
  en: {
    eyebrow: "PROCLASS NEXUS · ACCOUNT DELETION",
    title: "Request account and data deletion",
    intro: "You can permanently delete your account and account-linked personal data from your signed-in account. This action cannot be undone.",
    stepsTitle: "Delete your account",
    steps: [
      "Sign in to PROCLASS NEXUS.",
      "Open Settings and choose Delete Account.",
      "Verify your identity with a recent sign-in and type DELETE to confirm.",
    ],
    deletedTitle: "What will be deleted",
    deleted: "Your Firebase Authentication account, personal profile and notifications, AI chats, exam results, personal requests, uploads stored under your account, and chat/contest/course-membership entries tied to your UID will be removed. Profile images, uploads, thumbnails, and community-logo files stored under your UID will also be deleted.",
    retainedTitle: "What may remain for other users",
    retained: "Communities, courses, and shared learning content used by other members will not be deleted. Your account ownership reference will be removed; some shared content may show an anonymous instructor label.",
    unavailableTitle: "Cannot sign in?",
    unavailable: "Send a deletion request from the email address registered to your account. We may ask for additional information to verify ownership. Do not send your password, one-time code, or login token by email.",
    emailAction: "Email a deletion request",
    loginAction: "Sign in",
    privacyAction: "Privacy Policy",
    success: "Your account and the data covered by deletion have been removed.",
    back: "Go back",
    language: "Language",
  },
} as const;

const PRIVACY_EMAIL = "priommozumder@gmail.com";

export default function AccountDeletionPage() {
  const [language, setLanguage] = useState<Language>("bn");
  const text = copy[language];
  const deleted = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("deleted") === "1";

  useEffect(() => {
    document.title = language === "bn"
      ? "Account deletion | PROCLASS NEXUS"
      : "Account deletion | PROCLASS NEXUS";
  }, [language]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-white/10 bg-background/90">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <div>
            <p className="text-xs font-bold tracking-[0.18em] text-primary">PROCLASS NEXUS</p>
            <p className="mt-1 text-xs text-muted-foreground">{text.eyebrow}</p>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setLanguage(language === "bn" ? "en" : "bn")}
              className="rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold hover:bg-white/5">
              {text.language}: {language === "bn" ? "বাংলা" : "English"}
            </button>
            <Link href="/onboarding" aria-label={text.back} className="rounded-lg p-2 text-muted-foreground hover:bg-white/5 hover:text-white">
              <ArrowLeft className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 py-8 sm:px-8 sm:py-12">
        <section className="rounded-3xl border border-red-500/20 bg-gradient-to-br from-red-500/10 via-card to-primary/5 p-6 sm:p-10">
          <div className="flex items-center gap-2 text-sm font-semibold text-red-300">
            <Trash2 className="h-4 w-4" />
            {text.eyebrow}
          </div>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">{text.title}</h1>
          <p className="mt-4 max-w-3xl text-sm leading-7 text-muted-foreground sm:text-base">{text.intro}</p>
          {deleted ? (
            <div role="status" className="mt-6 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-sm text-emerald-200">
              {text.success}
            </div>
          ) : null}
        </section>

        <div className="mt-6 grid gap-5 md:grid-cols-2">
          <section className="glass-card rounded-2xl p-5 sm:p-6">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <ShieldCheck className="h-5 w-5 text-primary" />{text.stepsTitle}
            </h2>
            <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm leading-6 text-muted-foreground">
              {text.steps.map((step) => <li key={step}>{step}</li>)}
            </ol>
            <Link href="/login" className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground">
              {text.loginAction}<ExternalLink className="h-4 w-4" />
            </Link>
          </section>

          <section className="glass-card rounded-2xl p-5 sm:p-6">
            <h2 className="text-lg font-bold">{text.deletedTitle}</h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">{text.deleted}</p>
          </section>

          <section className="glass-card rounded-2xl p-5 sm:p-6 md:col-span-2">
            <h2 className="text-lg font-bold">{text.retainedTitle}</h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">{text.retained}</p>
          </section>

          <section className="glass-card rounded-2xl p-5 sm:p-6 md:col-span-2">
            <h2 className="text-lg font-bold">{text.unavailableTitle}</h2>
            <p className="mt-3 text-sm leading-7 text-muted-foreground">{text.unavailable}</p>
            <a href={`mailto:${PRIVACY_EMAIL}?subject=${encodeURIComponent("PROCLASS NEXUS account deletion request")}`}
              className="mt-5 inline-flex items-center gap-2 rounded-xl border border-white/10 px-4 py-3 text-sm font-semibold hover:bg-white/5">
              <Mail className="h-4 w-4" />{text.emailAction}
            </a>
          </section>
        </div>

        <footer className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-white/10 pt-5 text-xs text-muted-foreground">
          <Link href="/privacy" className="hover:text-primary">{text.privacyAction}</Link>
          <a href={`mailto:${PRIVACY_EMAIL}`} className="hover:text-primary">{PRIVACY_EMAIL}</a>
        </footer>
      </main>
    </div>
  );
}
