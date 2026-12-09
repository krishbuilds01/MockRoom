"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { topics } from "@/lib/problems";
import { INTERVIEWERS } from "@/lib/interviewers";
import { buildResumeQuestionsLocal, postResumeQuestions, RESUME_QUESTIONS_KEY, RESUME_STORAGE_KEY } from "@/lib/resume";
import { markFreshStart } from "@/lib/activeSession";
import { clearResumeState } from "@/lib/resumeState";
import CompanySelect from "@/components/CompanySelect";
import { companies } from "@/lib/companies";

const selCls = "border-accent bg-accent-soft";
const unselCls = "border-line bg-panel hover:border-line2";
const focusCls = "transition focus-visible:outline-2 focus-visible:outline-accent focus-visible:outline-offset-2";

const FORMATS = [
  { id: "technical", label: "Technical", desc: "Coding room with an editor and test cases. Your code is watched live." },
  { id: "general", label: "Live voice", desc: "Spoken interview. Five questions, with a follow-up on each." },
  { id: "resume", label: "My resume", desc: "Questions built from your own resume: projects, skills, experience." },
] as const;

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line py-7 first:border-t-0 first:pt-0 sm:grid sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-8">
      <div>
        <h2 className="text-sm font-medium text-neutral-900">{title}</h2>
        {hint && <p className="mt-1 text-xs leading-5 text-neutral-500">{hint}</p>}
      </div>
      <div className="mt-3 min-w-0 sm:mt-0">{children}</div>
    </section>
  );
}

function SummaryRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-3">
      <dt className="text-sm text-neutral-500">{label}</dt>
      <dd className="text-right text-sm font-medium text-neutral-900">{value}</dd>
    </div>
  );
}

export default function SetupForm() {
  const router = useRouter();
  const [type, setType] = useState<"general" | "technical" | "resume">("technical");
  const [difficulty, setDifficulty] = useState("Mid");
  const [companyId, setCompanyId] = useState("any");
  const [topic, setTopic] = useState("HashMap");
  const [interviewerId, setInterviewerId] = useState("maya");
  const [resumeText, setResumeText] = useState("");
  const [resumeSaved, setResumeSaved] = useState(false);
  const [resumeBusy, setResumeBusy] = useState(false);
  const [resumeError, setResumeError] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(RESUME_STORAGE_KEY);
      if (saved) {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setResumeText(saved);
        setResumeSaved(true);
      }
    } catch {}
  }, []);

  useEffect(() => {
    const resetTransient = () => {
      setResumeBusy(false);
      setResumeError("");
    };
    resetTransient();
    const onVisibility = () => {
      if (document.visibilityState === "visible") resetTransient();
    };
    window.addEventListener("pageshow", resetTransient);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("pageshow", resetTransient);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  function start() {
    if (type === "resume") {
      void startResume();
      return;
    }
    if (type === "technical") {
      const q = new URLSearchParams({ difficulty, topic, interviewer: interviewerId });
      if (companyId !== "any") q.set("company", companyId);
      markFreshStart("technical");
      clearResumeState("technical");
      router.push(`/interview/technical?${q}`);
    } else {
      const q = new URLSearchParams({ difficulty, interviewer: interviewerId });
      if (companyId !== "any") q.set("company", companyId);
      markFreshStart("general");
      clearResumeState("general");
      router.push(`/interview/general?${q}`);
    }
  }

  async function startResume() {
    const text = resumeText.trim();
    if (text.length < 100) {
      setResumeError("That is too short to build questions from. Paste the parts about your projects and skills.");
      return;
    }
    setResumeError("");
    setResumeBusy(true);
    try {
      const result = (await postResumeQuestions(text, interviewerId)) || { questions: buildResumeQuestionsLocal(text), engine: "local" as const };
      try {
        sessionStorage.setItem(RESUME_QUESTIONS_KEY, JSON.stringify(result.questions));
        localStorage.setItem(RESUME_STORAGE_KEY, text);
      } catch {}
      const q = new URLSearchParams({ difficulty, resume: "1", interviewer: interviewerId });
      if (companyId !== "any") q.set("company", companyId);
      markFreshStart("general");
      clearResumeState("general");
      router.push(`/interview/general?${q}`);
    } finally {
      setResumeBusy(false);
    }
  }

  function deleteSavedResume() {
    try {
      localStorage.removeItem(RESUME_STORAGE_KEY);
    } catch {}
    setResumeText("");
    setResumeSaved(false);
  }

  async function onResumeFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text().catch(() => "");
    if (text) {
      setResumeText(text);
      setResumeError("");
    } else {
      setResumeError("That file could not be read. Paste the text instead.");
    }
    e.target.value = "";
  }

  const formatLabel = FORMATS.find((f) => f.id === type)?.label ?? "Technical";
  const interviewerName = INTERVIEWERS.find((p) => p.id === interviewerId)?.name ?? "Maya";
  const companyName = companies.find((c) => c.id === companyId)?.name ?? "Any company";

  return (
    <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_340px] lg:gap-12">
      <div>
        <Section title="Format" hint="How the interview runs">
          <div className="grid gap-3 sm:grid-cols-3" role="group" aria-label="Interview format">
            {FORMATS.map((f) => (
              <button
                type="button"
                key={f.id}
                onClick={() => setType(f.id)}
                aria-pressed={type === f.id}
                className={`${focusCls} rounded-lg border p-4 text-left ${type === f.id ? selCls : unselCls}`}
              >
                <span className="block text-[15px] font-medium text-neutral-900">{f.label}</span>
                <span className="mt-1.5 block text-[13px] leading-5 text-neutral-600">{f.desc}</span>
              </button>
            ))}
          </div>
        </Section>

        <Section title="Interviewer" hint="Both push back on weak answers">
          <div className="grid gap-3 sm:grid-cols-2" role="group" aria-label="Interviewer">
            {INTERVIEWERS.map((p) => (
              <button
                type="button"
                key={p.id}
                onClick={() => setInterviewerId(p.id)}
                aria-pressed={interviewerId === p.id}
                className={`${focusCls} flex w-full items-center gap-3.5 rounded-lg border p-4 text-left ${interviewerId === p.id ? selCls : unselCls}`}
              >
                <span className="avatar h-11 w-11 text-base" aria-hidden="true">{p.name.charAt(0)}</span>
                <span>
                  <span className="block text-[15px] font-medium text-neutral-900">{p.name}</span>
                  <span className="mt-0.5 block text-xs text-neutral-500">{p.gender} interviewer</span>
                </span>
              </button>
            ))}
          </div>
        </Section>

        <Section title="Difficulty" hint="How hard the questions get">
          <div className="grid grid-cols-3 gap-3" role="group" aria-label="Difficulty">
            {["Easy", "Mid", "Hard"].map((d) => (
              <button
                type="button"
                key={d}
                onClick={() => setDifficulty(d)}
                aria-pressed={difficulty === d}
                className={`${focusCls} flex h-11 items-center justify-center rounded-lg border text-sm ${difficulty === d ? `${selCls} font-medium text-neutral-900` : `${unselCls} text-neutral-700`}`}
              >
                {d}
              </button>
            ))}
          </div>
        </Section>

        <Section title="Company" hint="Questions in that company's style">
          <CompanySelect value={companyId} onChange={setCompanyId} />
        </Section>

        {type === "technical" && (
          <Section title="Topic" hint="What the coding round focuses on">
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3" role="group" aria-label="Topic">
              {topics.map((t) => (
                <button
                  type="button"
                  key={t}
                  onClick={() => setTopic(t)}
                  aria-pressed={topic === t}
                  className={`${focusCls} flex h-10 items-center justify-center rounded-lg border text-sm ${topic === t ? `${selCls} font-medium text-neutral-900` : `${unselCls} text-neutral-700`}`}
                >
                  {t}
                </button>
              ))}
            </div>
          </Section>
        )}

        {type === "resume" && (
          <Section title="Your resume" hint="Stays in this browser, on this device">
            <label htmlFor="resume-text" className="sr-only">Your resume</label>
            <textarea
              id="resume-text"
              value={resumeText}
              onChange={(e) => setResumeText(e.target.value)}
              rows={8}
              placeholder="Paste your resume here: projects, skills, experience. Plain text works best."
              className="input resize-y leading-6"
            />
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <label className="btn btn-ghost cursor-pointer">
                Upload .txt or .md
                <input type="file" accept=".txt,.md,text/plain,text/markdown" onChange={onResumeFile} className="sr-only" />
              </label>
              {resumeSaved && (
                <button type="button" onClick={deleteSavedResume} className="btn btn-ghost">Delete saved resume</button>
              )}
            </div>
            {resumeError && <p className="mt-2 text-xs leading-5 text-red-600" role="alert">{resumeError}</p>}
          </Section>
        )}
      </div>

      <aside className="lg:sticky lg:top-20">
        <div className="card p-6">
          <h2 className="text-base font-medium text-neutral-900">Your interview</h2>
          <dl className="mt-2 divide-y divide-line">
            <SummaryRow label="Format" value={formatLabel} />
            <SummaryRow label="Interviewer" value={interviewerName} />
            <SummaryRow label="Difficulty" value={difficulty} />
            <SummaryRow label="Company" value={companyName} />
            {type === "technical" && <SummaryRow label="Topic" value={topic} />}
            {type === "resume" && <SummaryRow label="Source" value="Your resume" />}
          </dl>
          <button type="button" onClick={start} disabled={resumeBusy} className="btn btn-primary mt-5 h-12 w-full text-[15px]">
            {type === "resume" ? (resumeBusy ? "Building your questions..." : "Start resume interview") : "Start interview"}
          </button>
          <p className="mt-3 text-[13px] leading-5 text-neutral-500">
            {type === "resume"
              ? "Your resume stays in this browser, stored only on this device. It is sent once, only to build your questions."
              : "Works best in Chrome. Allow camera and mic when asked."}
          </p>
        </div>
      </aside>
    </div>
  );
}
