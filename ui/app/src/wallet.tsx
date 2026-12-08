// Wallet: wagmi 2 + RainbowKit 2 (shipped — the RainbowKit build
// worked and its WalletConnect setup did not block).
//
// Live on Celo mainnet (42220, Forno) only. With
// VITE_WALLETCONNECT_PROJECT_ID set, the default RainbowKit wallet
// list is used (WalletConnect + injected). Without it, the modal lists
// installed (EIP-6963) wallets only — no WalletConnect origin is named
// in the CSP in that case. Either way the app never holds a key: every
// signature happens in the visitor's wallet.
import { connectorsForWallets, darkTheme, getDefaultConfig, lightTheme, RainbowKitProvider } from "@rainbow-me/rainbowkit";
import { injectedWallet } from "@rainbow-me/rainbowkit/wallets";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { WagmiProvider, createConfig, http } from "wagmi";
import { celo } from "wagmi/chains";
import { CHAINS, PRODUCT_NAME } from "../../shared/config.js";

const projectId = import.meta.env.VITE_WALLETCONNECT_PROJECT_ID as string | undefined;

const chains = [celo] as const;

export const wagmiConfig = projectId
  ? getDefaultConfig({
      appName: PRODUCT_NAME,
      projectId,
      chains,
      ssr: false,
      transports: {
        [celo.id]: http(CHAINS.mainnet.rpc),
      },
    })
  : createConfig({
      chains,
      connectors: connectorsForWallets(
        [{ groupName: "Installed", wallets: [injectedWallet] }],
        { appName: PRODUCT_NAME, projectId: "injected-only" },
      ),
      transports: {
        [celo.id]: http(CHAINS.mainnet.rpc),
      },
    });

const queryClient = new QueryClient();

// RainbowKit's default accent is bright blue (#0E76FD), a second accent
// that exists nowhere in the Wrackline system. Theme it to the system's
// primary button instead: ink on light, off-white on dark. The hex values
// match --dark/--primary and --on-primary in src/tokens.css (RainbowKit
// takes literal colours, not var() references).
function useRainbowKitTheme() {
  const [dark, setDark] = useState(
    () =>
      typeof document !== "undefined" &&
      document.documentElement.getAttribute("data-theme") === "dark",
  );
  useEffect(() => {
    const el = document.documentElement;
    const update = () => setDark(el.getAttribute("data-theme") === "dark");
    update();
    const obs = new MutationObserver(update);
    obs.observe(el, { attributes: true, attributeFilter: ["data-theme"] });
    return () => obs.disconnect();
  }, []);
  return useMemo(
    () =>
      dark
        ? darkTheme({
            accentColor: "#F2F2F2",
            accentColorForeground: "#141414",
            borderRadius: "large",
            fontStack: "system",
          })
        : lightTheme({
            accentColor: "#1C1C1C",
            accentColorForeground: "#F2F2F2",
            borderRadius: "large",
            fontStack: "system",
          }),
    [dark],
  );
}

export function WalletProviders({ children }: { children: ReactNode }) {
  const theme = useRainbowKitTheme();
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider theme={theme}>{children}</RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}

export const WALLET_CONNECT_ENABLED = Boolean(projectId);
