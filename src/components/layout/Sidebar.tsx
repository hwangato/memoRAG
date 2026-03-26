import { useEffect } from "react";
import {
  MessageSquare,
  Database,
  Wrench,
  Brain,
  Settings,
  Plus,
  PanelLeftClose,
  PanelLeft,
  Trash2,
  Plug,
} from "lucide-react";
import { useAppStore } from "../../stores/appStore";
import { useConversationStore } from "../../stores/conversationStore";

const navItems = [
  { id: "chat" as const, label: "对话", icon: MessageSquare },
  { id: "knowledge-bases" as const, label: "知识库", icon: Database },
  { id: "skills" as const, label: "Skill", icon: Wrench },
  { id: "mcp" as const, label: "MCP", icon: Plug },
  { id: "memory" as const, label: "记忆", icon: Brain },
  { id: "settings" as const, label: "设置", icon: Settings },
];

export default function Sidebar() {
  const { activeView, setActiveView, sidebarCollapsed, toggleSidebar } =
    useAppStore();
  const {
    conversations,
    currentConversation,
    fetchAll,
    select,
    remove,
  } = useConversationStore();

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleNewChat = () => {
    select(null);
    setActiveView("chat");
  };

  const handleSelectConv = (conv: typeof conversations[0]) => {
    select(conv);
    setActiveView("chat");
  };

  return (
    <aside
      className={`h-screen flex flex-col border-r border-gray-200 dark:border-gray-800 bg-gray-100/50 dark:bg-gray-900/50 transition-all duration-200 ${
        sidebarCollapsed ? "w-16" : "w-[260px]"
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between p-4 h-14">
        {!sidebarCollapsed && (
          <h1 className="text-lg font-bold text-violet-600 dark:text-violet-400">
            memoRAG
          </h1>
        )}
        <button
          onClick={toggleSidebar}
          className="p-1.5 rounded-md hover:bg-gray-200 dark:hover:bg-gray-800 text-gray-500"
        >
          {sidebarCollapsed ? (
            <PanelLeft size={18} />
          ) : (
            <PanelLeftClose size={18} />
          )}
        </button>
      </div>

      {/* New Chat Button */}
      <div className="px-3 mb-2">
        <button
          onClick={handleNewChat}
          className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium border border-gray-300 dark:border-gray-700 hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors ${
            sidebarCollapsed ? "justify-center" : ""
          }`}
        >
          <Plus size={16} />
          {!sidebarCollapsed && "新对话"}
        </button>
      </div>

      {/* Conversation List */}
      <div className="flex-1 overflow-y-auto px-2">
        {!sidebarCollapsed &&
          (conversations.length === 0 ? (
            <p className="text-xs text-gray-400 dark:text-gray-600 px-2 py-4 text-center">
              暂无对话记录
            </p>
          ) : (
            <div className="space-y-0.5">
              {conversations.map((conv) => (
                <div
                  key={conv.id}
                  onClick={() => handleSelectConv(conv)}
                  className={`group flex items-center gap-2 px-3 py-2 rounded-lg text-sm cursor-pointer transition-colors ${
                    currentConversation?.id === conv.id
                      ? "bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300"
                      : "text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-800"
                  }`}
                >
                  <MessageSquare size={14} className="shrink-0" />
                  <span className="flex-1 truncate text-xs">
                    {conv.title}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      remove(conv.id);
                    }}
                    className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-red-50 dark:hover:bg-red-900/20 text-gray-400 hover:text-red-500"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          ))}
      </div>

      {/* Navigation */}
      <nav className="border-t border-gray-200 dark:border-gray-800 p-2">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveView(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                sidebarCollapsed ? "justify-center" : ""
              } ${
                isActive
                  ? "bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300"
                  : "text-gray-600 dark:text-gray-400 hover:bg-gray-200 dark:hover:bg-gray-800"
              }`}
              title={sidebarCollapsed ? item.label : undefined}
            >
              <Icon size={18} />
              {!sidebarCollapsed && item.label}
            </button>
          );
        })}
      </nav>
    </aside>
  );
}
