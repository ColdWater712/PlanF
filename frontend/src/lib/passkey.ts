"use client";

import { apiFetch, ApiError, setLastEmail, setToken } from "./api";
import { User } from "./types";

interface PasskeyCapabilities {
  supported: boolean;
  conditionalGet: boolean;
  platformAuthenticator: boolean;
}

type PublicKeyCredentialStatic = typeof PublicKeyCredential & {
  getClientCapabilities?: () => Promise<Record<string, boolean>>;
  parseCreationOptionsFromJSON?: (json: unknown) => PublicKeyCredentialCreationOptions;
  parseRequestOptionsFromJSON?: (json: unknown) => PublicKeyCredentialRequestOptions;
  signalUnknownCredential?: (opts: { rpId: string; credentialId: string }) => Promise<void>;
};

let polyfillLoaded = false;

async function ensurePolyfill(): Promise<void> {
  if (polyfillLoaded || typeof window === "undefined") return;
  try {
    await import("webauthn-polyfills");
  } catch {
    // ignore if unavailable
  }
  polyfillLoaded = true;
}

export async function checkPasskeySupport(): Promise<PasskeyCapabilities> {
  if (typeof window === "undefined" || !("PublicKeyCredential" in window)) {
    return { supported: false, conditionalGet: false, platformAuthenticator: false };
  }

  await ensurePolyfill();
  const PKC = window.PublicKeyCredential as PublicKeyCredentialStatic;

  try {
    if (typeof PKC.getClientCapabilities === "function") {
      const caps = await PKC.getClientCapabilities();
      const platform = Boolean(caps.passkeyPlatformAuthenticator);
      const conditional = Boolean(caps.conditionalGet);
      return {
        supported: platform || Boolean(caps.userVerifyingPlatformAuthenticator),
        conditionalGet: conditional,
        platformAuthenticator: platform,
      };
    }
  } catch {
    // fallback below
  }

  try {
    const uvpa = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    return {
      supported: uvpa,
      conditionalGet: false,
      platformAuthenticator: uvpa,
    };
  } catch {
    return { supported: false, conditionalGet: false, platformAuthenticator: false };
  }
}

export async function registerPasskeyOnDevice(deviceName?: string): Promise<{
  ok: boolean;
  message: string;
}> {
  if (typeof window === "undefined" || !("PublicKeyCredential" in window)) {
    return { ok: false, message: "Browser ini tidak mendukung login sidik jari / passkey." };
  }

  await ensurePolyfill();
  const PKC = window.PublicKeyCredential as PublicKeyCredentialStatic;

  const creationOptionsJSON = await apiFetch<Record<string, unknown>>(
    "/auth/passkey/register/options",
    {
      method: "POST",
      body: JSON.stringify({ promotion: false }),
    }
  );

  if (typeof PKC.parseCreationOptionsFromJSON !== "function") {
    return { ok: false, message: "Browser Anda belum mendukung format WebAuthn terbaru." };
  }

  const publicKey = PKC.parseCreationOptionsFromJSON(creationOptionsJSON);

  let credential: Credential | null = null;
  try {
    credential = await navigator.credentials.create({ publicKey });
  } catch (err) {
    const e = err as Error;
    if (e.name === "InvalidStateError") {
      return { ok: false, message: "Sidik jari / passkey perangkat ini sudah terdaftar di akun Anda." };
    }
    if (e.name === "NotAllowedError" || e.name === "AbortError") {
      return { ok: false, message: "Pendaftaran sidik jari dibatalkan." };
    }
    if (e.name === "SecurityError") {
      return { ok: false, message: "Passkey memerlukan koneksi HTTPS atau localhost." };
    }
    return { ok: false, message: "Gagal membuat passkey di perangkat ini." };
  }

  if (!credential || !("toJSON" in credential)) {
    return { ok: false, message: "Kredensial tidak valid." };
  }

  const encoded = (credential as PublicKeyCredential & { toJSON: () => Record<string, unknown> }).toJSON();
  const rpId = publicKey.rp.id || "";
  const credId = String(encoded.id || "");

  try {
    const res = await apiFetch<{ message: string }>("/auth/passkey/register/verify", {
      method: "POST",
      body: JSON.stringify({
        ...encoded,
        name: deviceName || undefined,
      }),
    });
    return { ok: true, message: res.message || "Sidik jari / passkey berhasil diaktifkan!" };
  } catch (serverErr) {
    if (PKC.signalUnknownCredential && rpId && credId) {
      await PKC.signalUnknownCredential({ rpId, credentialId: credId }).catch(() => {});
    }
    return {
      ok: false,
      message:
        serverErr instanceof ApiError
          ? serverErr.message
          : "Gagal memverifikasi passkey di server.",
    };
  }
}

export async function loginWithPasskey(options?: {
  signal?: AbortSignal;
  conditional?: boolean;
}): Promise<{ ok: boolean; cancelled?: boolean; message?: string }> {
  if (typeof window === "undefined" || !("PublicKeyCredential" in window)) {
    return { ok: false, message: "Browser ini tidak mendukung passkey." };
  }

  await ensurePolyfill();
  const PKC = window.PublicKeyCredential as PublicKeyCredentialStatic;

  const loginOptionsJSON = await apiFetch<Record<string, unknown>>(
    "/auth/passkey/login/options",
    { method: "POST" }
  );

  if (typeof PKC.parseRequestOptionsFromJSON !== "function") {
    return { ok: false, message: "Browser belum mendukung WebAuthn JSON parsing." };
  }

  const publicKey = PKC.parseRequestOptionsFromJSON(loginOptionsJSON);

  let credential: Credential | null = null;
  try {
    credential = await navigator.credentials.get({
      publicKey,
      signal: options?.signal,
      ...(options?.conditional ? { mediation: "conditional" as CredentialMediationRequirement } : {}),
    });
  } catch (err) {
    const e = err as Error;
    if (e.name === "NotAllowedError" || e.name === "AbortError") {
      return { ok: false, cancelled: true };
    }
    return { ok: false, message: "Gagal membaca sidik jari / passkey." };
  }

  if (!credential || !("toJSON" in credential)) {
    return { ok: false, message: "Kredensial tidak valid." };
  }

  const encoded = (credential as PublicKeyCredential & { toJSON: () => Record<string, unknown> }).toJSON();
  const rpId = publicKey.rpId || "";
  const credId = String(encoded.id || "");

  try {
    const res = await apiFetch<{ user: User; token: string }>("/auth/passkey/login/verify", {
      method: "POST",
      body: JSON.stringify(encoded),
    });
    setToken(res.token, true);
    if (res.user?.email) {
      setLastEmail(res.user.email);
    }
    return { ok: true };
  } catch (serverErr) {
    if (
      serverErr instanceof ApiError &&
      serverErr.status === 404 &&
      PKC.signalUnknownCredential &&
      rpId &&
      credId
    ) {
      await PKC.signalUnknownCredential({ rpId, credentialId: credId }).catch(() => {});
    }
    return {
      ok: false,
      message:
        serverErr instanceof ApiError
          ? serverErr.message
          : "Verifikasi login sidik jari gagal.",
    };
  }
}
