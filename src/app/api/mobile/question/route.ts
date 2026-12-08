import { fieldsToEmail, sendEmail } from "@/lib/email";
import { corsJson, corsPreflight } from "@/lib/mobile-cors";
import { bearerSession } from "@/lib/mobile-auth";
import { failsFormChecks, tooManyLinks } from "@/lib/spam";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function OPTIONS() {
  return corsPreflight();
}

// "Ask us a question" from the app. Emails the team like the website's contact
// form. Vercel BotID only works in a browser, so the app relies on the other
// checks the site uses: a hidden decoy field, a minimum time on the form, and
// a limit on links. Signed-in clients are named in the email.
export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return corsJson({ error: "Please complete the form." }, { status: 400 });
  }
  const name = String(body.name ?? "").trim().slice(0, 200);
  const email = String(body.email ?? "").trim().slice(0, 200);
  const phone = String(body.phone ?? "").trim().slice(0, 50);
  const message = String(body.message ?? "").trim().slice(0, 5000);

  if (!name || !message) {
    return corsJson({ error: "Please add your name and your question." }, { status: 400 });
  }
  if (!EMAIL_RE.test(email)) {
    return corsJson({ error: "Please enter a valid email address." }, { status: 400 });
  }
  // Looks like spam: say it was sent so there's no reason to retry, but don't email it.
  if (failsFormChecks(body) || tooManyLinks([name, message])) {
    return corsJson({ ok: true });
  }

  const session = await bearerSession(request);
  const rows: [string, string][] = [
    ["Name", name],
    ["Email", email],
    ...(phone ? ([["Phone", phone]] as [string, string][]) : []),
    ...(session ? ([["Client login", session.name || session.slug]] as [string, string][]) : []),
    ["Question", message],
  ];
  const { html, text } = fieldsToEmail("New question from the MM Digital app", rows);
  try {
    const ok = await sendEmail({ subject: `App question from ${name}`, html, text, replyTo: email });
    if (!ok) throw new Error("send failed");
    return corsJson({ ok: true });
  } catch {
    return corsJson({ error: "Sorry, we couldn't send that. Please email info@mm-digi.co.uk or call 07880 601123." }, { status: 502 });
  }
}
