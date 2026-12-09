import TopNav from "@/components/TopNav";
import SetupForm from "@/components/SetupForm";

export default function SetupPage() {
  return (
    <div className="min-h-dvh bg-paper">
      <TopNav />
      <main className="mx-auto w-full max-w-6xl px-5 pb-16 sm:px-8">
        <header className="pt-12">
          <h1 className="text-4xl font-medium leading-tight tracking-tight text-neutral-900 sm:text-[40px]">Set up your interview</h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-neutral-600">
            Pick a mode, an interviewer and a difficulty, then start. Just open it and practice.
          </p>
        </header>
        <div className="mt-10">
          <SetupForm />
        </div>
      </main>
    </div>
  );
}
