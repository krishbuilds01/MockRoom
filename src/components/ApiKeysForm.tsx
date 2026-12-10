"use client";

import { signIn, useSession } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";

type Provider = "gemini" | "openrouter";
type KeyStatus = { set: boolean; last4: string | null };

const PROVIDERS: Array<{
  id: Provider;
  name: string;
  powers: string;
  getKeyUrl: string;
  getKeyLabel: string;
  placeholder: string;
}> = [
  {
    id: "gemini",
    name: "Gemini API key",
    powers: "Powers the AI interviewer, her voice and Live mode. A free key from Google AI Studio is enough.",
    getKeyUrl: "https://aistudio.google.com/apikey",
    getKeyLabel: "Get a free Gemini key",
    placeholder: "AIza...",
  },
  {
    id: "openrouter",
    name: "OpenRouter API key",
    powers: "Backup brain for the interviewer when no Gemini key is set. Free models work on a free key.",
    getKeyUrl: "https://openrouter.ai/settings/keys",
    getKeyLabel: "Get an OpenRouter key",
    placeholder: "sk-or-...",
  },
];

function KeyRow({ provider, status, onChange }: { provider: (typeof PROVIDERS)[number]; status: KeyStatus | null; onChange: () => void }) {
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function save() {
    if (!value.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/keys", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider: provider.id, key: value }),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) throw new Error(data?.error || "Could not save the key.");
      setValue("");
      onChange();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not save the key.");
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch(`/api/keys?provider=${provider.id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Could not remove the key.");
      onChange();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not remove the key.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="grid gap-3 border-t border-line py-6 first:border-t-0 first:pt-0 sm:grid-cols-[220px_1fr] sm:gap-8">
      <div>
        <h2 className="text-sm font-semibold text-neutral-900">{provider.name}</h2>
        <p className="mt-1 text-xs leading-5 text-neutral-500">{provider.powers}</p>
        <a href={provider.getKeyUrl} target="_blank" rel="noreferrer" className="mt-2 inline-block text-xs font-medium text-accent underline-offset-2 hover:underline">
          {provider.getKeyLabel}
        </a>
      </div>
      <div>
        {status?.set ? (
          <div className="flex flex-wrap items-center gap-3">
            <span className="rounded-md border border-line2 bg-panel2 px-3 py-2 text-sm text-neutral-700">
              Saved ····{status.last4}
            </span>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => void remove()} disabled={busy}>
              Remove
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="password"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder={provider.placeholder}
              autoComplete="off"
              className="h-11 w-full rounded-lg border border-line2 bg-panel px-3 text-sm text-neutral-900 outline-none placeholder:text-neutral-400 focus:border-accent"
            />
            <button type="button" className="btn btn-primary btn-sm h-11 shrink-0 px-5" onClick={() => void save()} disabled={busy || !value.trim()}>
              {busy ? "Saving..." : "Save key"}
            </button>
          </div>
        )}
        {error && <p className="mt-2 text-xs text-red-400">{error}</p>}
      </div>
    </section>
  );
}

export default function ApiKeysForm() {
  const { data: session, status: sessionStatus } = useSession();
  const [keys, setKeys] = useState<Record<Provider, KeyStatus> | null>(null);
  const [configured, setConfigured] = useState(true);
  const [loadError, setLoadError] = useState("");

  const applyData = useCallback((data: { configured?: boolean; keys?: Record<Provider, KeyStatus> } | null) => {
    if (data) {
      setConfigured(data.configured !== false);
      setKeys(data.keys ?? null);
    }
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/keys");
      if (res.status === 401) return;
      applyData((await res.json().catch(() => null)) as { configured?: boolean; keys?: Record<Provider, KeyStatus> } | null);
    } catch {
      setLoadError("Could not load your keys. Refresh and try again.");
    }
  }, [applyData]);

  useEffect(() => {
    if (!session?.user) return;
    let live = true;
    fetch("/api/keys")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (live) applyData(data as { configured?: boolean; keys?: Record<Provider, KeyStatus> } | null);
      })
      .catch(() => {
        if (live) setLoadError("Could not load your keys. Refresh and try again.");
      });
    return () => {
      live = false;
    };
  }, [session, applyData]);

  if (sessionStatus === "loading") return <p className="text-sm text-neutral-500">Loading...</p>;

  if (!session?.user) {
    return (
      <div className="rounded-lg border border-line bg-panel p-5">
        <p className="text-sm leading-6 text-neutral-700">Sign in first. Your keys are tied to your account, so they are used only for your interviews.</p>
        <button type="button" className="btn btn-secondary btn-sm mt-4" onClick={() => void signIn("github")}>
          Sign in with GitHub
        </button>
      </div>
    );
  }

  if (!configured) {
    return <p className="text-sm leading-6 text-neutral-700">Key storage is not switched on for this deployment yet, so interviews use the app&apos;s default setup.</p>;
  }

  return (
    <div>
      {PROVIDERS.map((provider) => (
        <KeyRow key={provider.id} provider={provider} status={keys?.[provider.id] ?? null} onChange={() => void load()} />
      ))}
      {loadError && <p className="mt-2 text-xs text-red-400">{loadError}</p>}
      <p className="mt-4 border-t border-line pt-4 text-xs leading-5 text-neutral-500">
        Your key is encrypted on the server before it is stored, and it is never shown in full again after you save it. It is used only to run your
        interviews. Remove it any time and the app goes back to its default setup.
      </p>
    </div>
  );
}
