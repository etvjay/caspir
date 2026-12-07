import { Deals } from "./pages/Deals";
import { Help } from "./pages/Help";
import { Home } from "./pages/Home";
import { NewDeal } from "./pages/NewDeal";
import { Verify } from "./pages/Verify";
import { Shell, useRoute } from "./components/Shell";

export function App() {
  const route = useRoute();
  return (
    <Shell route={route}>
      {route === "home" && <Home />}
      {route === "new" && <NewDeal />}
      {route === "deals" && <Deals />}
      {route === "verify" && <Verify />}
      {route === "help" && <Help />}
    </Shell>
  );
}
