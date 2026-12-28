import type { NextConfig } from "next";
import fs from "node:fs";
import path from "node:path";

// "@mlc-ai/web-llm" powers the OPTIONAL in-browser AI mode of the chat. If it has not been installed, point the import at a
// harmless stand-in so the build does not warn on every page. Once you run `npm install @mlc-ai/web-llm` the real package is used.
const hasWebLlm = fs.existsSync(path.join(process.cwd(), "node_modules", "@mlc-ai", "web-llm"));

// Extra image hosts (comma separated) once you move off Unsplash, e.g. "res.cloudinary.com,cdn.yourdomain.com"
const extraHosts = (process.env.NEXT_PUBLIC_IMAGE_HOSTS || "")
  .split(",")
  .map((h) => h.trim())
  .filter(Boolean);

// Browser features this site never uses are switched off, so even an injected script could not reach them. The ones it does use
// (voice input, the "near me" lookups, copy buttons, share, fullscreen games) stay on for this site only.
const PERMISSIONS_POLICY = [
  "camera=()", "microphone=(self)", "geolocation=(self)",
  "payment=()", "usb=()", "bluetooth=()", "serial=()", "hid=()", "midi=()", "display-capture=()",
  "accelerometer=()", "gyroscope=()", "magnetometer=()", "xr-spatial-tracking=()", "browsing-topics=()",
].join(", ");

const nextConfig: NextConfig = {
  allowedDevOrigins: ["192.168.1.100:3000", "192.168.1.100", "192.168.1.24"],
  poweredByHeader: false,
  turbopack: hasWebLlm ? {} : { resolveAlias: { "@mlc-ai/web-llm": "./src/lib/stubs/webllm-missing.ts" } },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com" },
      ...extraHosts.map((hostname) => ({ protocol: "https" as const, hostname })),
    ],
  },
  // Easy-to-guess addresses for the owner panel all lead to the real sign-in.
  async redirects() {
    return ["/login", "/signin", "/dashboard", "/owner", "/administrator", "/cms"].map((source) => ({ source, destination: "/admin", permanent: false }));
  },
  async headers() {
    return [
      {
        // Everything except the live demos (below) can never be put inside someone else's page.
        source: "/((?!demo(?:/|$)).*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: PERMISSIONS_POLICY },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          // Script rules are left to Next's own handling; these directives close the other doors (plugins, base-tag and form hijacking, framing).
          { key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'none'" },
          // A stricter script/style/connect policy in REPORT-ONLY mode: nothing is blocked, but browsers report what it would block to
          // /api/csp-report and Admin → Health lists it. Once that list is quiet for a few weeks the policy can be made enforcing.
          { key: "Content-Security-Policy-Report-Only", value: "default-src 'self'; script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com https://cdn.jsdelivr.net https://cdnjs.cloudflare.com https://unpkg.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' data: https://fonts.gstatic.com; img-src 'self' data: blob: https:; media-src 'self' blob: data: https:; connect-src 'self'; frame-src 'self' https://www.google.com https://maps.google.com https://challenges.cloudflare.com https://www.youtube.com; worker-src 'self' blob:; manifest-src 'self'; base-uri 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'none'; report-uri /api/csp-report" },
        ],
      },
      {
        // Never let a browser or CDN keep API responses (tickets, admin data, studio sites).
        source: "/api/:path*",
        headers: [
          { key: "Cache-Control", value: "no-store" },
          // Other websites cannot embed or read these responses in their own pages.
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
          { key: "X-Permitted-Cross-Domain-Policies", value: "none" },
          // API answers are data, never pages: nothing in them may run, load or be framed.
          { key: "Content-Security-Policy", value: "default-src 'none'; frame-ancestors 'none'" },
        ],
      },
      {
        // Studio demo sites may be shown inside THIS site's own pages (portfolio preview), and nowhere else.
        source: "/demo/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: PERMISSIONS_POLICY },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
        ],
      },
    ];
  },
};

export default nextConfig;
