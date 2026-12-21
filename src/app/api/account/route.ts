import { accountLabel } from "@/lib/account";
import { isOwnPageRequest, notAllowed } from "@/lib/same-origin";

// Read on every request, so the label follows a change to .env after a restart.
export const dynamic = "force-dynamic";

export function GET(req: Request) {
  if (!isOwnPageRequest(req)) return notAllowed();
  return Response.json({ label: accountLabel() });
}
