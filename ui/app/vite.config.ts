import { fileURLToPath } from "node:url";
import type { IncomingMessage, ServerResponse } from "node:http";
import { defineConfig, loadEnv, type Plugin, type PreviewServer, type ViteDevServer } from "vite";
import react from "@vitejs/plugin-react";

// CSP generated at build time from the RPC list. WalletConnect origins
// are included ONLY when a WalletConnect project id is configured
// (VITE_WALLETCONNECT_PROJECT_ID); without it the app uses injected
// wallets only and the CSP names no WalletConnect origin.
function cspMeta(walletConnect: boolean): string {
  const connect = [
    "'self'",
    "https://forno.celo.org",
  ];
  if (walletConnect) {
    connect.push(
      "https://api.web3modal.org",
      "https://*.walletconnect.com",
      "https://*.walletconnect.org",
      "wss://relay.walletconnect.com",
      "wss://*.walletconnect.com",
      "wss://*.walletconnect.org",
    );
  }
  const policy = [
    "default-src 'self'",
    // 'wasm-unsafe-eval' (not 'unsafe-eval'): snarkjs fullProve compiles
    // the invoice wasm in this tab. Without it the browser refuses
    // WebAssembly.compile() and the in-browser proof fails — surfaced
    // 2026-12-07 once the Buffer shim unblocked proving. No eval() of
    // JavaScript is allowed; this only permits WASM compilation.
    "script-src 'self' 'wasm-unsafe-eval'",
    // snarkjs spawns its proving workers from Blob URLs (the worker code
    // is bundled with the app; the blob only wraps it). Without
    // worker-src, script-src is the fallback and 'self' does not cover
    // blob: — worker creation is blocked and fullProve hangs with no
    // error. Surfaced 2026-12-07 as 4 blocked blob-worker errors.
    "worker-src 'self' blob:",
    // RainbowKit injects inline <style> elements at runtime and the
    // browser checks each one against this hash list (D3's method:
    // measured live in the browser, not assumed). The hashes below
    // are the CURRENT ones — the unslop theme change (ink/off-white
    // accent instead of RainbowKit's default blue) changed the
    // [data-rk] variable style, so D3's hash no longer matched and
    // the Connect button and modal rendered unstyled on every route.
    // Re-measure in the browser if the RainbowKit theme changes:
    //   light [data-rk] vars (2271 chars, lightTheme accent #1C1C1C)
    //   dark  [data-rk] vars (2359 chars, darkTheme accent #F2F2F2)
    //   modal scroll-lock (.with-scroll-bars-hidden, 775 chars,
    //     injected when the Connect modal opens, either theme)
    //   empty style (sha256 of "", transiently inserted by
    //     RainbowKit when the theme switches; allows only an
    //     empty style element, nothing else)
    "style-src 'self' 'sha256-UXUM2hmFaqKjVRe7tkFmgP3BF0w88GigsfrBo5poPU8=' 'sha256-GFO8xdvIc9cCuq6hI+eN6AO6coeSOwlOOA+sxnPWLAU=' 'sha256-nzTgYzXYDNe6BAHiiI7NNlfK8n/auuOAhh2t92YvuXo=' 'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src ${connect.join(" ")}`,
    "object-src 'none'",
    "base-uri 'self'",
    // NOTE: no frame-ancestors here. It is a header-only directive and
    // is ignored when delivered via <meta> (CSP spec), and GitHub Pages
    // sends no CSP header, so it was never enforced — only a console
    // warning on every load (D8). The landing dropped it for the same
    // reason; the app follows so the console stays clean.
  ].join("; ");
  return `<meta http-equiv="Content-Security-Policy" content="${policy}">`;
}

// Textile's RFQ API sends no CORS headers (OPTIONS 404, POST 200
// with no Access-Control-Allow-Origin — verified 2026-12-07), so the
// published static site cannot call it from the browser at all. The
// app calls the same-origin /textile path instead; in dev and in
// `vite preview` this middleware forwards it to the live API. It uses
// globalThis.fetch (undici), which honours the egress proxy — vite's
// built-in http-proxy does not, and its direct TLS dial fails on this
// network (EPROTO wrong version number, verified 2026-12-07). On
// GitHub Pages there is no server, and the app takes a pasted firm
// quote instead (see src/lib/textile.ts).
function textileProxy(): Plugin {
  const handler = async (req: IncomingMessage, res: ServerResponse, next: () => void): Promise<void> => {
    if (!req.url?.startsWith("/textile/")) return next();
    const target = `https://api.textilecredit.com${req.url.slice("/textile".length)}`;
    try {
      const body = await new Promise<Buffer>((resolve, reject) => {
        const chunks: Buffer[] = [];
        req.on("data", (c: Buffer) => chunks.push(c));
        req.on("end", () => resolve(Buffer.concat(chunks)));
        req.on("error", reject);
      });
      const upstream = await fetch(target, {
        method: req.method,
        headers: { "content-type": req.headers["content-type"] ?? "application/json" },
        body: req.method === "GET" || req.method === "HEAD" ? undefined : new Uint8Array(body),
        signal: AbortSignal.timeout(30_000),
      });
      const text = await upstream.text();
      res.writeHead(upstream.status, {
        "content-type": upstream.headers.get("content-type") ?? "application/json",
      });
      res.end(text);
    } catch (e) {
      res.writeHead(502, { "content-type": "application/json" });
      res.end(JSON.stringify({ error: `textile proxy: ${e instanceof Error ? e.message : String(e)}` }));
    }
  };
  return {
    name: "caspir-textile-proxy",
    configureServer(server: ViteDevServer) {
      server.middlewares.use(handler);
    },
    configurePreviewServer(server: PreviewServer) {
      server.middlewares.use(handler);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const walletConnect = Boolean(env.VITE_WALLETCONNECT_PROJECT_ID);
  return {
    base: "./",
    plugins: [
      react(),
      {
        name: "csp-meta",
        transformIndexHtml(html) {
          return html.replace("<!-- CSP -->", cspMeta(walletConnect));
        },
      },
      textileProxy(),
    ],
    server: {
      fs: {
        // The app imports the shared facts (ui/shared/config.js) and
        // the shared scene (ui/shared/scene.js) from outside its root.
        allow: [fileURLToPath(new URL("..", import.meta.url))],
      },
    },
  };
});
