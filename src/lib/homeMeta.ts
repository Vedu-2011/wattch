import { countBoth } from "@/lib/countWords";
import { labelCounts } from "@/lib/plans/data";

/** The English home's title and description, also the fallback for a page that sets none (layout.tsx). */
export const homeMeta = () => ({
  title: "Wattch — your power plan, read for real",
  description: `Wattch reads the fine print on every electricity plan in Houston and Dallas–Fort Worth and shows what each one really costs at your usage. ${countBoth(labelCounts("houston"), labelCounts("dallas"), "en")}`,
});
