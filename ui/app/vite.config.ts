import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// CSP generated at build time from the RPC list. WalletConnect origins
// are included ONLY when a WalletConnect project id is configured
// (VITE_WALLETCONNECT_PROJECT_ID); without it the app uses injected
// wallets only and the CSP names no WalletConnect origin.
function cspMeta(walletConnect: boolean): string {
  const connect = [
    "'self'",
    "https://celo-sepolia.drpc.org",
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
    "script-src 'self'",
    "style-src 'self' 'sha256-digGk6H6raFg2+m4OcOSDWeN38nmFsnOhvmQFGrkZAo='", // RainbowKit injects one inline <style> ([data-rk] vars, 2309 chars); allowed by hash only — verified live in the browser, no 'unsafe-inline'.
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src ${connect.join(" ")}`,
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'none'",
  ].join("; ");
  return `<meta http-equiv="Content-Security-Policy" content="${policy}">`;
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
