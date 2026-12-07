import { StrictMode } from "react";
import "./polyfills"; // Buffer shim — must run before snarkjs/circomlibjs load.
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
