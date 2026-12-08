import { StrictMode } from "react";
import "./polyfills"; // Buffer shim — must run before snarkjs/circomlibjs load.
import "../../shared/fonts.css"; // Geist + Geist Mono @font-face (D7: the app
// named Geist in tokens.css but never loaded it; Vite bundles the woff2
// files from ui/vendor/fonts/ into dist/assets, same origin so the
// font-src 'self' CSP covers them).
import { createRoot } from "react-dom/client";
import "@rainbow-me/rainbowkit/styles.css";
import "./tokens.css";
import "./index.css";
import { App } from "./App";
import { WalletProviders } from "./wallet";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <WalletProviders>
      <App />
    </WalletProviders>
  </StrictMode>,
);
