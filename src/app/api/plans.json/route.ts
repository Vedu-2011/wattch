import { buildExtensionData, EXT_SITE } from "@/lib/extensionData";
import { HEADLINE_KWH } from "@/lib/headline";
import { clientPlans, snapshotInfo } from "@/lib/plans/data";

/**
 * GET /api/plans.json → every plan Wattch read (Houston + Dallas), keyed by Power to Choose's plan ID, with just the
 * numbers the bill math needs. Static (built with the site). The Chrome extension ships a copy of this file.
 */
export async function GET() {
  const data = buildExtensionData(
    { houston: clientPlans("houston"), dallas: clientPlans("dallas") },
    { builtAt: snapshotInfo.builtAt, site: EXT_SITE, defaultKwh: HEADLINE_KWH },
  );
  return Response.json(data, { headers: { "access-control-allow-origin": "*" } });
}
