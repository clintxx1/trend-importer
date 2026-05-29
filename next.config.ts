import type { NextConfig } from "next";

// Which origins may embed the /embed page in an <iframe>. Defaults to "*"
// (any site) so the friend's WebIQ HMI can embed it without extra config.
// For production, set EMBED_FRAME_ANCESTORS to the WebIQ origin(s), e.g.
//   EMBED_FRAME_ANCESTORS="https://hmi.example.com https://*.smart-hmi.de"
const FRAME_ANCESTORS = process.env.EMBED_FRAME_ANCESTORS ?? "*";

// Note: sql.js loads its .wasm at runtime from /public/sql-wasm.wasm (see
// scripts/copy-wasm.mjs + lib/parsers/sqlite worker), so no bundler/wasm
// configuration is required here.
const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        // Allow the embed view to be framed by the host HMI.
        source: "/embed",
        headers: [
          {
            key: "Content-Security-Policy",
            value: `frame-ancestors ${FRAME_ANCESTORS};`,
          },
        ],
      },
    ];
  },
};

export default nextConfig;
