/** Called when API returns 401 — registered by AuthProvider */
let onSessionInvalid: ((message: string) => void) | null = null;

export function setSessionInvalidHandler(handler: (message: string) => void) {
  onSessionInvalid = handler;
}

export function notifySessionInvalid(message: string) {
  onSessionInvalid?.(message);
}
