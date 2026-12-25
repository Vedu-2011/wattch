// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { readDirect } from "./fetchEfl";

const file = vi.hoisted((): { bytes: Uint8Array } => ({ bytes: new Uint8Array() }));
vi.mock("./safeFetch", () => ({ fetchPublic: async (url: string) => ({ status: 200, bytes: file.bytes, finalUrl: url }) }));

/** A made-up label with this many pages, each saying the same thing. */
function pdf(pages: number): Uint8Array {
  const words = "BT /F1 12 Tf 40 700 Td (Electricity Facts Label. Average price per kWh 500 kWh 15.1 1000 kWh 12.2 2000 kWh 13.3) Tj ET";
  const kids = Array.from({ length: pages }, (_, i) => `${i + 5} 0 R`).join(" ");
  const objects = ["<</Type/Catalog/Pages 2 0 R>>", `<</Type/Pages/Kids[${kids}]/Count ${pages}>>`, `<</Length ${words.length}>>stream\n${words}\nendstream`, "<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>",
    ...Array<string>(pages).fill("<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 3 0 R/Resources<</Font<</F1 4 0 R>>>>>>")];
  let body = "%PDF-1.4\n";
  const at = objects.map((o, i) => { const start = body.length; body += `${i + 1} 0 obj${o}endobj\n`; return start; });
  const table = at.map((n) => `${String(n).padStart(10, "0")} 00000 n \n`).join("");
  return new TextEncoder().encode(`${body}xref\n0 ${at.length + 1}\n0000000000 65535 f \n${table}trailer<</Size ${at.length + 1}/Root 1 0 R>>\nstartxref\n${body.length}\n%%EOF`);
}

describe("a label's length", () => {
  it("reads a short label and refuses a file with far more pages than any label has", async () => {
    file.bytes = pdf(2);
    expect((await readDirect("https://provider.test/a.pdf")).text).toContain("Electricity Facts Label");
    file.bytes = pdf(41);
    await expect(readDirect("https://provider.test/b.pdf")).rejects.toThrow("too long to be a label");
  });
});
