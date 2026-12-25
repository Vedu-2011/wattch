/**
 * The protective headers every answer carries (next.config.ts). No page here is made to be embedded in another site.
 *
 * Scripts: 'unsafe-inline' stays because Next writes small inline scripts into pages built ahead of time; a one-time
 * code per visit would mean building every page again on every visit. No visitor's text is ever put into HTML as code
 * (React escapes it), and scripts from any other site are refused.
 */
export function securityHeaders(isDev: boolean): { key: string; value: string }[] {
  const policy = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${isDev ? " ws:" : ""}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
  ].join("; ");
  const off = ["camera", "microphone", "geolocation", "payment", "usb", "serial", "bluetooth", "hid", "midi", "display-capture", "accelerometer", "gyroscope", "magnetometer", "clipboard-read"];
  return [
    { key: "Content-Security-Policy", value: policy },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    // the site itself only copies a link
    { key: "Permissions-Policy", value: [...off.map((f) => `${f}=()`), "clipboard-write=(self)"].join(", ") },
  ];
}
