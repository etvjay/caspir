// Wallet: wagmi 2 + RainbowKit 2 (shipped — the RainbowKit build
// worked and its WalletConnect setup did not block).
//
// With VITE_WALLETCONNECT_PROJECT_ID set, the default RainbowKit
// wallet list is used (WalletConnect + injected). Without it, the
// modal lists installed (EIP-6963) wallets only — no WalletConnect
// origin is named in the CSP in that case. Either way the app never
// holds a key: every signature happens in the visitor's wallet.
import { connectorsForWallets, getDefaultConfig, RainbowKitProvider } from "@rainbow-me/rainbowkit";
import { injectedWallet } from "@rainbow-me/rainbowkit/wallets";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { WagmiProvider, createConfig, http } from "wagmi";
import { celo, celoSepolia } from "wagmi/chains";
import { CHAINS, PRODUCT_NAME } from "../../shared/config.js";

const projectId = import.meta.env.VITE_WALLETCONNECT_PROJECT_ID as string | undefined;

const chains = [celoSepolia, celo] as const;

export const wagmiConfig = projectId
  ? getDefaultConfig({
      appName: PRODUCT_NAME,
      projectId,
      chains,
      ssr: false,
      transports: {
        [celoSepolia.id]: http(CHAINS.sepolia.rpc),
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
        [celoSepolia.id]: http(CHAINS.sepolia.rpc),
        [celo.id]: http(CHAINS.mainnet.rpc),
      },
    });

const queryClient = new QueryClient();

export function WalletProviders({ children }: { children: ReactNode }) {
  return (
    <WagmiProvider config={wagmiConfig}>
      <QueryClientProvider client={queryClient}>
        <RainbowKitProvider>{children}</RainbowKitProvider>
      </QueryClientProvider>
    </WagmiProvider>
  );
}

export const WALLET_CONNECT_ENABLED = Boolean(projectId);
