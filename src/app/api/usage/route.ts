import { accountFor } from "@/lib/account";
import { budgetFor, budgetStatus } from "@/lib/budget";
import { isOwnPageRequest, notAllowed } from "@/lib/same-origin";
import { accountDays, usageSummary } from "@/lib/usage";

export const dynamic = "force-dynamic";

/** What one of the listed accounts used through this app, and its budget if .env sets one. */
export function GET(req: Request) {
  if (!isOwnPageRequest(req)) return notAllowed();
  const account = accountFor(new URL(req.url).searchParams.get("account"));
  if (!account) return Response.json({ error: { message: "Unknown account." } }, { status: 404 });
  const { budget, problems } = budgetFor(account.label);
  return Response.json({
    account: account.label,
    ...usageSummary(account.label),
    budget: budget ? budgetStatus(budget, accountDays(account.label)) : null,
    budgetProblems: problems,
  });
}
