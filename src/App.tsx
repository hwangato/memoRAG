import { useState } from "react";
import Sidebar from "./components/layout/Sidebar";
import { useAppStore } from "./stores/appStore";
import ChatPage from "./pages/ChatPage";
import KnowledgeBasesPage from "./pages/KnowledgeBasesPage";
import KnowledgeBaseDetailPage from "./pages/KnowledgeBaseDetailPage";
import SettingsPage from "./pages/SettingsPage";
import SkillsPage from "./pages/SkillsPage";
import McpPage from "./pages/McpPage";
import MemoryPage from "./pages/MemoryPage";
import type { KnowledgeBase } from "./types";

function App() {
  const activeView = useAppStore((s) => s.activeView);
  const [selectedKb, setSelectedKb] = useState<KnowledgeBase | null>(null);

  const renderPage = () => {
    if (activeView === "knowledge-bases" && selectedKb) {
      return (
        <KnowledgeBaseDetailPage
          kb={selectedKb}
          onBack={() => setSelectedKb(null)}
        />
      );
    }

    switch (activeView) {
      case "chat":
        return <ChatPage />;
      case "knowledge-bases":
        return <KnowledgeBasesPage onSelectKb={setSelectedKb} />;
      case "skills":
        return <SkillsPage />;
      case "mcp":
        return <McpPage />;
      case "memory":
        return <MemoryPage />;
      case "settings":
        return <SettingsPage />;
      default:
        return <ChatPage />;
    }
  };

  return (
    <div className="flex h-screen overflow-hidden">
      <Sidebar />
      <main className="flex-1 overflow-hidden">{renderPage()}</main>
    </div>
  );
}

export default App;
