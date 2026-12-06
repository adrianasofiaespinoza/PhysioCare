import { useState } from "react";
import { Layout, type Navigation } from "./components/shell";
import { DataProvider, useData } from "./data";
import { Agenda } from "./pages/Agenda";
import { BillingPage } from "./pages/Billing";
import { Home } from "./pages/Home";
import { Patients } from "./pages/Patients";
import { Reports } from "./pages/Reports";
import { Sessions } from "./pages/Sessions";
import { Settings } from "./pages/Settings";
import { Staff } from "./pages/Staff";
import { Treatments } from "./pages/Treatments";

function Screens() {
  const [nav, setNav] = useState<Navigation>({ view: "home" });
  const { loading } = useData();
  // A new key remounts the screen, so a parameter (patient, date) always applies.
  const key = `${nav.view}:${nav.param ?? ""}`;

  const screen = () => {
    switch (nav.view) {
      case "patients":
        return <Patients key={key} param={nav.param} onNavigate={setNav} />;
      case "agenda":
        return <Agenda key={key} param={nav.param} onNavigate={setNav} />;
      case "treatments":
        return <Treatments onNavigate={setNav} />;
      case "sessions":
        return <Sessions onNavigate={setNav} />;
      case "billing":
        return <BillingPage onNavigate={setNav} />;
      case "reports":
        return <Reports />;
      case "staff":
        return <Staff />;
      case "settings":
        return <Settings key={key} param={nav.param} />;
      default:
        return <Home onNavigate={setNav} />;
    }
  };

  return (
    <Layout
      view={nav.view}
      onNavigate={(next) => {
        setNav(next);
        document.querySelector("main")?.parentElement?.scrollTo({ top: 0 });
      }}
    >
      {loading ? <p className="py-20 text-center text-ink-soft">Loading PhysioCare…</p> : screen()}
    </Layout>
  );
}

export default function App() {
  return (
    <DataProvider>
      <Screens />
    </DataProvider>
  );
}
