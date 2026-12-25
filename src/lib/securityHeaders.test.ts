import { describe, expect, it } from "vitest";
import config from "../../next.config";
import { securityHeaders } from "./securityHeaders";

const map = (isDev: boolean) => Object.fromEntries(securityHeaders(isDev).map((h) => [h.key, h.value]));

describe("protective headers", () => {
  it("go out with every address on the site", async () => {
    const rules = await config.headers!();
    expect(rules).toHaveLength(1);
    expect(rules[0].source).toBe("/:path*");
    expect(rules[0].headers).toEqual(securityHeaders(false));
    expect(config.poweredByHeader).toBe(false);
  });
  it("allow only this site's own files, and nobody may put the site in a frame", () => {
    const csp = map(false)["Content-Security-Policy"];
    for (const rule of ["default-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'"]) expect(csp).toContain(rule);
    expect(csp).not.toMatch(/https?:|\*|unsafe-eval|ws:/);
  });
  it("turn off what the site doesn't use", () => {
    const h = map(false);
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["Permissions-Policy"]).toMatch(/camera=\(\).*microphone=\(\).*geolocation=\(\)/);
  });
});
