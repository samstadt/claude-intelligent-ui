import { accountFor } from "@/lib/account";
import { isOwnPageRequest, notAllowed } from "@/lib/same-origin";
import { usageSummary } from "@/lib/usage";

export const dynamic = "force-dynamic";

/** What one of the listed accounts used through this app (see src/lib/usage.ts). */
export function GET(req: Request) {
  if (!isOwnPageRequest(req)) return notAllowed();
  const account = accountFor(new URL(req.url).searchParams.get("account"));
  if (!account) return Response.json({ error: { message: "Unknown account." } }, { status: 404 });
  return Response.json({ account: account.label, ...usageSummary(account.label) });
}
