// Shell: our own layout — sidebar (Deals / New deal / Verify /
// History / Docs), top bar (theme toggle + wallet widget), no footer.
// Light is the default theme; the toggle stores wl-theme (shared
// boot.js applies it before first paint). A "Celo mainnet · Live"
// pill is always visible in the top bar: the app is live on mainnet
// and writes go through the visitor's wallet, simulated first.
import { useEffect, useState, type ReactNode } from "react";
import { PRODUCT_NAME, PRODUCT_TAGLINE } from "../../../shared/config.js";
import { Backdrop } from "./Backdrop";
import { Pill } from "./Pill";
import { WalletWidget } from "./WalletWidget";

export type Route = "home" | "new" | "deals" | "verify" | "help";

export const ROUTES: { id: Route; hash: string; label: string }[] = [
  { id: "home", hash: "#/home", label: "Home" },
  { id: "new", hash: "#/deals/new", label: "New deal" },
  { id: "deals", hash: "#/deals", label: "Deals" },
  { id: "verify", hash: "#/verify", label: "Verify" },
  { id: "help", hash: "#/help", label: "Help" },
];

export function useRoute(): Route {
  const read = (): Route => {
    const h = window.location.hash;
    if (h.startsWith("#/deals/new")) return "new";
    if (h.startsWith("#/deals")) return "deals";
    if (h.startsWith("#/verify")) return "verify";
    if (h.startsWith("#/help")) return "help";
    return "home";
  };
  const [route, setRoute] = useState<Route>(read);
  useEffect(() => {
    const onHash = () => setRoute(read());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  return route;
}

function useTheme() {
  const [theme, setTheme] = useState<"light" | "dark">(
    document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light",
  );
  const toggle = () => {
    const next = theme === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", next);
    try {
      localStorage.setItem("wl-theme", next);
    } catch {
      // Storage blocked: the switch still works for this visit.
    }
    setTheme(next);
  };
  return { theme, toggle };
}

export function Shell({ route, children }: { route: Route; children: ReactNode }) {
  const { theme, toggle } = useTheme();
  const [navOpen, setNavOpen] = useState(false);

  useEffect(() => {
    document.title = `${PRODUCT_NAME} — Prove it without showing it`;
  }, []);

  useEffect(() => {
    setNavOpen(false);
    window.scrollTo(0, 0);
    const h = document.getElementById("page-title");
    h?.focus();
  }, [route]);

  return (
    <div className="shell">
      <Backdrop />
      <aside className={`sidebar ${navOpen ? "open" : ""}`} aria-label="Main navigation">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true"><img src="caspir-mark-light-64.png" alt="" width="22" height="22" /></span>
          <span>
            <span className="brand-name">{PRODUCT_NAME}</span>
            <span className="brand-tag" style={{ display: "block" }}>{PRODUCT_TAGLINE}</span>
          </span>
        </div>
        <nav>
          <div className="nav-group micro">Deals</div>
          {ROUTES.map((r) => (
            <a key={r.id} className={`nav-link ${route === r.id ? "on" : ""}`} href={r.hash} aria-current={route === r.id ? "page" : undefined}>
              <span className="dot" aria-hidden="true" />
              {r.label}
            </a>
          ))}
        </nav>
        <div className="side-foot">
          <span>
            Docs live at <a href="../docs/">../docs/</a> · landing at <a href="../landing/">../landing/</a>
          </span>
          <span>Celo mainnet · live</span>
        </div>
      </aside>
      <div className="main">
        <header className="appbar">
          <button
            type="button"
            className="icon-btn menu-btn"
            aria-label="Open navigation"
            aria-expanded={navOpen}
            onClick={() => setNavOpen((v) => !v)}
          >
            ☰
          </button>
          <Pill status="ok">Celo mainnet · Live</Pill>
          <span className="spacer" />
          <button
            type="button"
            className="icon-btn"
            onClick={toggle}
            aria-pressed={theme === "light"}
            aria-label={theme === "light" ? "Switch to dark theme" : "Switch to light theme"}
            title={theme === "light" ? "Dark theme" : "Light theme"}
          >
            {theme === "light" ? "☾" : "☀"}
          </button>
          <span className="wallet-slot">
            <WalletWidget />
          </span>
        </header>
        <main className="page" aria-labelledby="page-title">
          {children}
        </main>
      </div>
    </div>
  );
}

export function PageHead({
  section,
  title,
  lede,
  tools,
}: {
  section: string;
  title: string;
  lede?: string;
  tools?: ReactNode;
}) {
  return (
    <div className="page-head">
      <h1 id="page-title" tabIndex={-1} className="two-tone">
        <span className="g">{section}</span>
        {title}
      </h1>
      {lede && <p className="lede">{lede}</p>}
      {tools && <div className="head-tools" style={{ marginTop: 12 }}>{tools}</div>}
    </div>
  );
}
