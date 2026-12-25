import { isIP } from "node:net";

/** Is this an address on the public internet? Everything private, local, shared or set aside for examples says no. */
function ipv4IsPublic(address: string): boolean {
  const parts = address.split(".").map(Number);
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return false;
  const [a, b, c] = parts;
  if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 169 && b === 254) return false; // includes the cloud's own settings address
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && (b === 168 || (b === 0 && (c === 0 || c === 2)) || (b === 88 && c === 99))) return false;
  if (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) return false;
  return !(a === 203 && b === 0 && c === 113);
}

function ipv6Groups(address: string): number[] | null {
  const halves = address.toLowerCase().split("::");
  const parse = (part: string) => (part ? part.split(":").map((g) => Number.parseInt(g, 16)) : []);
  const left = parse(halves[0]), right = halves.length === 2 ? parse(halves[1]) : [];
  const zeros = 8 - left.length - right.length;
  if (halves.length > 2 || zeros < 0 || (halves.length === 1 && zeros !== 0)) return null;
  const groups = [...left, ...Array<number>(zeros).fill(0), ...right];
  return groups.every((g) => Number.isInteger(g) && g >= 0 && g <= 0xffff) ? groups : null;
}

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return ipv4IsPublic(address);
  // an IPv4 address written inside IPv6 (::ffff:…, with dots or a zone) is refused, not translated: public sites never need it
  if (family !== 6 || /[.%]/.test(address)) return false;
  const g = ipv6Groups(address);
  // only 2000::/3 is the public internet; the lines below are the parts of it set aside for tunnels and examples
  if (!g || (g[0] & 0xe000) !== 0x2000) return false;
  if (g[0] === 0x2001 && (g[1] === 0x0db8 || g[1] < 0x0200)) return false;
  return g[0] !== 0x2002 && !(g[0] === 0x3fff && g[1] < 0x1000);
}
