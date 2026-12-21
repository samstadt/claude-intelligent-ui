// The Claude account picked in the header, remembered in this browser. The chat's requests
// read it when they are sent, so a switch applies from the next question on.
const KEY = "claude-account";

export function chosenAccount(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function chooseAccount(label: string | null) {
  try {
    if (label) localStorage.setItem(KEY, label);
    else localStorage.removeItem(KEY);
  } catch {
    // Storage blocked: the server's default account is used.
  }
}

/** fetch, with the chosen account named in a header (URL-encoded, so any label is a valid header). */
export const fetchWithAccount: typeof fetch = (input, init) => {
  const label = chosenAccount();
  if (!label) return fetch(input, init);
  const headers = new Headers(init?.headers);
  headers.set("x-claude-account", encodeURIComponent(label));
  return fetch(input, { ...init, headers });
};
