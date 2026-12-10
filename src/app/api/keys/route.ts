import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import {
  deleteUserKey,
  getUserKeyStatus,
  isKeyProvider,
  keyStorageReady,
  saveUserKey,
  validKeyShape,
} from "@/lib/userKeys";

async function userId(): Promise<string | null> {
  const session = await auth();
  return session?.user?.id ?? null;
}

export async function GET() {
  const uid = await userId();
  if (!uid) return NextResponse.json({ error: "Signed out" }, { status: 401 });
  if (!keyStorageReady()) return NextResponse.json({ configured: false, keys: null });
  return NextResponse.json({ configured: true, keys: await getUserKeyStatus(uid) });
}

export async function PUT(req: NextRequest) {
  const uid = await userId();
  if (!uid) return NextResponse.json({ error: "Signed out" }, { status: 401 });
  if (!keyStorageReady()) {
    return NextResponse.json({ error: "Key storage is not configured on the server." }, { status: 501 });
  }
  const body = (await req.json().catch(() => null)) as { provider?: unknown; key?: unknown } | null;
  if (!isKeyProvider(body?.provider) || typeof body?.key !== "string") {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
  const key = body.key.trim();
  if (!validKeyShape(body.provider, key)) {
    return NextResponse.json(
      {
        error:
          body.provider === "gemini"
            ? "That does not look like a Gemini API key (it starts with AIza)."
            : "That does not look like an OpenRouter API key (it starts with sk-or-).",
      },
      { status: 400 },
    );
  }
  const saved = await saveUserKey(uid, body.provider, key);
  if (!saved) return NextResponse.json({ error: "Could not save the key. Try again." }, { status: 500 });
  return NextResponse.json({ ok: true, keys: await getUserKeyStatus(uid) });
}

export async function DELETE(req: NextRequest) {
  const uid = await userId();
  if (!uid) return NextResponse.json({ error: "Signed out" }, { status: 401 });
  const provider = req.nextUrl.searchParams.get("provider");
  if (!isKeyProvider(provider)) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const removed = await deleteUserKey(uid, provider);
  if (!removed) return NextResponse.json({ error: "Could not remove the key. Try again." }, { status: 500 });
  return NextResponse.json({ ok: true, keys: await getUserKeyStatus(uid) });
}
