import type { Metadata } from "next";
import TopNav from "@/components/TopNav";
import ApiKeysForm from "@/components/ApiKeysForm";

export const metadata: Metadata = {
  title: "API keys · Mock Room",
  description: "Add your own Gemini or OpenRouter API key so your interviews run on your own free quota.",
};

export default function SettingsPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-page text-neutral-900 antialiased">
      <TopNav />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6 sm:py-12">
        <h1 className="text-3xl font-semibold tracking-tight text-neutral-950 sm:text-4xl">API keys</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-neutral-600 sm:text-base">
          Bring your own key. Add a free Gemini key and Maya runs on your own quota: smarter questions, real counter-questions and her better voice,
          at no cost to you or the app.
        </p>
        <div className="mt-8">
          <ApiKeysForm />
        </div>
      </main>
    </div>
  );
}
