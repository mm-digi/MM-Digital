import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

// Read-only Gmail access for the staff admin. Adapted from the Gmail connector
// in GhostCore: PKCE sign-in, metadata-only message reads, Google's own error text.

export const GMAIL_SCOPES = ["openid", "email", "https://www.googleapis.com/auth/gmail.readonly"];
const API = "https://gmail.googleapis.com/gmail/v1/users/me";

export class GmailError extends Error {
  constructor(
    public kind: "unauthorized" | "scope" | "rate_limit" | "network" | "provider",
    message: string,
  ) {
    super(message);
    this.name = "GmailError";
  }
}

function oauthEnv() {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) throw new Error("GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET are not set.");
  return { clientId, clientSecret };
}

/** The address Google sends people back to. Add it to the OAuth client in Google Cloud. */
export function gmailRedirectUri(origin: string) {
  const base = (process.env.GMAIL_REDIRECT_ORIGIN || origin).replace(/\/$/, "");
  return `${base}/api/admin/gmail/callback/`;
}

export const oauthSecret = () => randomBytes(32).toString("base64url");
const challenge = (verifier: string) => createHash("sha256").update(verifier).digest("base64url");

export function stateMatches(a?: string | null, b?: string | null) {
  if (!a || !b) return false;
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function gmailAuthorisationUrl(redirectUri: string, state: string, verifier: string, loginHint?: string) {
  const { clientId } = oauthEnv();
  const query = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GMAIL_SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
    code_challenge: challenge(verifier),
    code_challenge_method: "S256",
  });
  if (loginHint) query.set("login_hint", loginHint);
  return `https://accounts.google.com/o/oauth2/v2/auth?${query}`;
}

export async function exchangeGmailCode(code: string, verifier: string, redirectUri: string) {
  const { clientId, clientSecret } = oauthEnv();
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
      code,
      code_verifier: verifier,
    }),
  });
  const body = (await response.json()) as {
    access_token?: string;
    refresh_token?: string;
    scope?: string;
    error_description?: string;
  };
  if (!response.ok || !body.access_token) throw new Error(body.error_description ?? "Google sign-in failed.");
  if (!body.scope?.includes("gmail.readonly")) throw new Error("Gmail read-only permission was not ticked. Connect again and allow it.");
  if (!body.refresh_token) throw new Error("Google did not give a lasting connection. Connect again.");
  return { accessToken: body.access_token, refreshToken: body.refresh_token };
}

export type GmailHeader = { name: string; value: string };
export type GmailMessage = {
  id: string;
  threadId: string;
  internalDate: string;
  labelIds?: string[];
  snippet?: string;
  payload?: { headers?: GmailHeader[] };
};

async function googleReason(response: Response) {
  try {
    const body = (await response.json()) as { error?: { message?: string; status?: string } };
    return [body.error?.status, body.error?.message].filter(Boolean).join(" ").slice(0, 160);
  } catch {
    return "";
  }
}

export class GmailClient {
  private access: string | null = null;
  constructor(private refreshToken: string) {}

  private async token() {
    if (this.access) return this.access;
    const { clientId, clientSecret } = oauthEnv();
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        grant_type: "refresh_token",
        refresh_token: this.refreshToken,
      }),
      signal: AbortSignal.timeout(15000),
    });
    const body = (await response.json()) as { access_token?: string };
    if (!response.ok || !body.access_token) {
      throw new GmailError("unauthorized", "Gmail access has expired or was removed. Connect the inbox again.");
    }
    this.access = body.access_token;
    return this.access;
  }

  private async get<T>(url: string): Promise<T> {
    let response: Response;
    try {
      response = await fetch(url, {
        headers: { Authorization: `Bearer ${await this.token()}` },
        signal: AbortSignal.timeout(15000),
        cache: "no-store",
      });
    } catch (error) {
      if (error instanceof GmailError) throw error;
      throw new GmailError("network", "Gmail could not be reached.");
    }
    if (!response.ok) {
      const reason = await googleReason(response);
      if (/mail service not enabled|failedPrecondition/i.test(reason)) {
        throw new GmailError("provider", "This Google account has no Gmail inbox.");
      }
      if (/has not been used|is disabled/i.test(reason)) {
        throw new GmailError("provider", "The Gmail API is not turned on in Google Cloud for this project.");
      }
      // Only a genuine missing-scope 403 asks for a reconnect; any other 403 shows Google's reason.
      const scopeMissing = response.status === 403 && /scope|insufficientPermissions/i.test(reason);
      const kind = response.status === 401 ? "unauthorized" : scopeMissing ? "scope" : response.status === 429 ? "rate_limit" : "provider";
      throw new GmailError(
        kind,
        kind === "scope"
          ? "Gmail read-only permission is missing. Connect again and allow it."
          : kind === "rate_limit"
            ? "Gmail is busy. Try again in a few minutes."
            : `Gmail couldn't be read (${response.status}${reason ? `: ${reason}` : ""}).`,
      );
    }
    return response.json() as Promise<T>;
  }

  profile() {
    return this.get<{ emailAddress: string }>(`${API}/profile`);
  }

  message(id: string) {
    return this.get<GmailMessage>(
      `${API}/messages/${encodeURIComponent(id)}?format=metadata&metadataHeaders=From&metadataHeaders=To&metadataHeaders=Cc&metadataHeaders=Subject&metadataHeaders=List-Unsubscribe&metadataHeaders=List-Id&metadataHeaders=Precedence`,
    );
  }

  /** Message ids matching a Gmail search, newest first. */
  async search(q: string, max = 500) {
    const ids: string[] = [];
    let pageToken: string | undefined;
    do {
      const url = new URL(`${API}/messages`);
      url.searchParams.set("q", q);
      url.searchParams.set("maxResults", "100");
      if (pageToken) url.searchParams.set("pageToken", pageToken);
      const data = await this.get<{ messages?: { id: string }[]; nextPageToken?: string }>(url.toString());
      for (const item of data.messages ?? []) ids.push(item.id);
      pageToken = data.nextPageToken;
    } while (pageToken && ids.length < max);
    return ids.slice(0, max);
  }
}

const clean = (value: string, max: number) =>
  value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

/** Every email address in a From/To/Cc header, lower-cased. */
export function addresses(raw: string) {
  return [...raw.matchAll(/[\w.+'-]+@[\w-]+(?:\.[\w-]+)+/g)].map((m) => m[0].toLowerCase());
}

const INVISIBLE = [0x034f, 0x200c, 0x200b, 0x00ad, 0x2007].map((c) => String.fromCharCode(c)).join("");
const PREVIEW_PADDING = new RegExp(`(?:[${INVISIBLE}]\s*){6,}`);

export function headersOf(message: GmailMessage) {
  const get = (name: string) => message.payload?.headers?.find((h) => h.name.toLowerCase() === name)?.value ?? "";
  return {
    from: addresses(get("from"))[0] ?? "",
    to: [...addresses(get("to")), ...addresses(get("cc"))],
    subject: clean(get("subject"), 200),
    snippet: clean(decodeEntities(message.snippet ?? ""), 240),
    sentAt: new Date(Number(message.internalDate) || Date.now()).toISOString(),
    /** Mailing-list mail: newsletters and marketing blasts carry these headers. */
    bulk:
      Boolean(get("list-unsubscribe") || get("list-id")) ||
      /^(bulk|list|junk)$/i.test(get("precedence").trim()) ||
      Boolean(message.labelIds?.includes("CATEGORY_PROMOTIONS")) ||
      // Marketing emails pad their preview line with invisible characters
      // (combining grapheme joiner, zero-width spaces, soft hyphens).
      PREVIEW_PADDING.test(message.snippet ?? "") ||
      /^\[test\]/i.test(get("subject").trim()),
  };
}

function decodeEntities(text: string) {
  return text
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}
