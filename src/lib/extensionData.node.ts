import raw from "../../data/plans.json";
import rawDallas from "../../data/plans-dallas.json";
import { buildExtensionData, EXT_SITE, type ExtData } from "@/lib/extensionData";
import { HEADLINE_KWH, toClientPlan } from "@/lib/headline";
import { parseSnapshot } from "@/lib/plans/snapshot";

/** The extension's data straight from the snapshot files (no server-only import, so tsx and vitest can run it). */
export function extensionData(): ExtData {
  const h = parseSnapshot(raw);
  const d = parseSnapshot(rawDallas);
  return buildExtensionData(
    { houston: h.plans.map(toClientPlan), dallas: d.plans.map(toClientPlan) },
    { builtAt: h.builtAt, site: EXT_SITE, defaultKwh: HEADLINE_KWH },
  );
}

export const extensionPlansJs = () =>
  `/* Wattch plan data — made by scripts/extension-data.ts from data/plans*.json. Do not edit by hand. */\nglobalThis.WattchData = ${JSON.stringify(extensionData())};\n`;
