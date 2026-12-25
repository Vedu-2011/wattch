import { describe, expect, it, vi } from "vitest";
import { clientPlans } from "@/lib/plans/data";
import { GET } from "./route";

vi.mock("server-only", () => ({}));

const planNames = clientPlans("houston").map((p) => p.planName).filter((n) => /^[\w ]+$/.test(n));

const get = (q: string) => GET(new Request(`http://x/api/remind?${q}`));

describe("/api/remind", () => {
  it("a calendar file, named in the visitor's language", async () => {
    const en = await get("end=2031-03-14&plan=Simple%20Saver%203");
    expect(en.headers.get("content-type")).toMatch(/text\/calendar/);
    expect(en.headers.get("content-disposition")).toBe('attachment; filename="wattch-reminder-2031-03-14.ics"');
    const es = await get("end=2031-03-14&lang=es");
    expect(es.headers.get("content-disposition")).toBe('attachment; filename="wattch-recordatorio-2031-03-14.ics"');
    expect(await es.text()).toContain("SUMMARY:Busca un nuevo plan de luz");
  });
  it("a bad date is a plain 400 in the visitor's language, never a file", async () => {
    const r = await get("end=2031-02-30&lang=es");
    expect(r.status).toBe(400);
    expect(r.headers.get("content-disposition")).toBeNull();
    expect(await r.text()).toMatch(/no parece una fecha/);
    expect((await get("end=2031-03-14%22%3B%20x%3D1")).status).toBe(400); // nothing odd ever reaches the file name
  });
  it("a link can't write its own words into someone's calendar: only real plan names are used", async () => {
    const real = planNames[0];
    const text = async (plan: string) => (await (await get(`end=2031-03-14&plan=${encodeURIComponent(plan)}`)).text()).replace(/\r\n /g, "");
    expect(await text(real)).toContain(`Your power plan (${real.replace(/,/g, "\\,")}) ends on`);
    for (const fake of ["Call 555-0100 now or your power is cut", `${real} call me`, "x\rATTACH:https://a.test", "x\r\nBEGIN:VALARM"]) {
      const ics = await text(fake);
      expect(ics).toContain("Your power plan ends on");
      expect(ics).not.toMatch(/555|call me|ATTACH/);
      expect(ics.match(/BEGIN:VALARM/g)).toHaveLength(1);
    }
  });
  it("always links to the real site, whatever address the request came in on", async () => {
    const ics = await (await GET(new Request("http://other.test/api/remind?end=2031-03-14"))).text();
    expect(ics).toContain("URL:https://getwattch.vercel.app/\r\n");
    expect(ics).not.toContain("other.test");
  });
});
