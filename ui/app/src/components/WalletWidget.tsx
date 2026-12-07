// Wallet widget: RainbowKit's connect modal for connecting; once
// connected, a chip with the chain mark, short address, and a real
// menu (arrow keys, Escape, focus returns to the chip).
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { useEffect, useRef, useState } from "react";
import { useAccount, useDisconnect } from "wagmi";
import { CHAINS } from "../../../shared/config.js";
import { shortAddress } from "../lib/format";

export function WalletWidget() {
  const { address, isConnected, chainId } = useAccount();
  const { disconnect } = useDisconnect();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const chipRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        chipRef.current?.focus();
      }
    };
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open ]);

  if (!isConnected || !address) {
    return <ConnectButton label="Connect wallet" showBalance={false} chainStatus="none" />;
  }

  const onSepolia = chainId === CHAINS.sepolia.id;
  const explorer = chainId === CHAINS.sepolia.id ? CHAINS.sepolia.explorer : CHAINS.mainnet.explorer;

  return (
    <div className="wallet-menu" ref={menuRef}>
      <button
        ref={chipRef}
        type="button"
        className="btn sm"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span aria-hidden="true">{onSepolia ? "●" : "○"}</span>
        {onSepolia ? "Celo Sepolia" : `Chain ${chainId ?? "?"}`} · {shortAddress(address)}
      </button>
      {open && (
        <div className="wallet-pop" role="menu" aria-label="Wallet">
          <div className="row">
            <div className="mono">{address}</div>
            <div>{onSepolia ? "Celo Sepolia — the live network in this build." : "Not on Celo Sepolia. Switch networks to use the app."}</div>
          </div>
          <button
            type="button"
            role="menuitem"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(address);
                setCopied(true);
                setTimeout(() => setCopied(false), 1600);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? "Copied" : "Copy address"}
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => window.open(`${explorer}/address/${address}`, "_blank", "noreferrer")}
          >
            View on explorer
          </button>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              disconnect();
              setOpen(false);
            }}
          >
            Disconnect
          </button>
        </div>
      )}
    </div>
  );
}
