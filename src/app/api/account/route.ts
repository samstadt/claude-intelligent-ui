import { accounts } from "@/lib/account";
import { isOwnPageRequest, notAllowed } from "@/lib/same-origin";

// Read on every request, so the list follows a change to .env after a restart.
export const dynamic = "force-dynamic";

/** The accounts the header can offer, default first. Profile names stay on the server. */
export function GET(req: Request) {
  if (!isOwnPageRequest(req)) return notAllowed();
  return Response.json({ accounts: accounts().map((a) => a.label) });
}
