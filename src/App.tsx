import { useState } from "react";
import { version } from "../package.json";
import { Header } from "./components/Header";
import { LoopStudio } from "./components/studio/LoopStudio";
import { BatchConverter } from "./components/batch/BatchConverter";
import { AboutDialogs } from "./components/AboutDialogs";
import { usePreventStrayDrops } from "./hooks/usePageGuards";
export function App() {
  const [activeTab, setActiveTab] = useState<"studio" | "batch">("studio");
  usePreventStrayDrops();
  return (
    <div className="app">
      <Header activeTab={activeTab} onTabChange={setActiveTab} />
      <main>
        <div className="workspace-slot" hidden={activeTab !== "studio"}>
          <LoopStudio active={activeTab === "studio"} />
        </div>
        <div className="workspace-slot" hidden={activeTab !== "batch"}>
          <BatchConverter />
        </div>
      </main>
      <footer className="statusbar">
        <span>Audio Lab v{version}</span>
        <span>
          Files stay on your device. Download results before closing or
          refreshing this page.
        </span>
        <AboutDialogs version={version} />
      </footer>
    </div>
  );
}
export default App;
