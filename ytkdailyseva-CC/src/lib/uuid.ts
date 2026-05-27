/**
 * UUID v4 — works on LAN HTTP (crypto.randomUUID needs HTTPS or localhost).
 */
function fallbackUuid(): string {
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function randomUUID(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    try {
      return crypto.randomUUID();
    } catch {
      /* non-secure context */
    }
  }
  return fallbackUuid();
}

/** Call once at app startup so third-party code can use crypto.randomUUID on LAN HTTP. */
export function installCryptoPolyfill(): void {
  if (typeof crypto === "undefined") return;
  if (typeof crypto.randomUUID === "function") {
    try {
      crypto.randomUUID();
      return;
    } catch {
      /* throws in non-secure context */
    }
  }
  (crypto as Crypto & { randomUUID: () => string }).randomUUID = fallbackUuid;
}
