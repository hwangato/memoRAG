import { useEffect, useState } from "react";
import { Pencil, Plus, Trash2, Loader2, X } from "lucide-react";
import { useMcpStore } from "../stores/mcpStore";

export default function McpPage() {
  const { config, configJson, loading, fetchConfig, saveConfig, toggleServer, deleteServer } =
    useMcpStore();
  const [showEditor, setShowEditor] = useState(false);
  const [editorJson, setEditorJson] = useState("");
  const [jsonError, setJsonError] = useState("");

  useEffect(() => {
    fetchConfig();
  }, [fetchConfig]);

  const openEditor = (template?: boolean) => {
    if (template) {
      const current = config ?? { mcpServers: {} };
      const withTemplate = {
        ...current,
        mcpServers: {
          ...current.mcpServers,
          "new-server": {
            name: "my-server",
            type: "stdio",
            command: "npx",
            args: ["-y", "package-name"],
            isActive: true,
          },
        },
      };
      setEditorJson(JSON.stringify(withTemplate, null, 2));
    } else {
      setEditorJson(
        configJson
          ? JSON.stringify(JSON.parse(configJson), null, 2)
          : '{\n  "mcpServers": {}\n}'
      );
    }
    setJsonError("");
    setShowEditor(true);
  };

  const handleSave = async () => {
    try {
      JSON.parse(editorJson);
      setJsonError("");
    } catch {
      setJsonError("JSON 格式错误，请检查后重试");
      return;
    }
    try {
      await saveConfig(editorJson);
      setShowEditor(false);
    } catch (e) {
      setJsonError("保存失败: " + String(e));
    }
  };

  const servers = config?.mcpServers
    ? Object.entries(config.mcpServers)
    : [];

  return (
    <div className="p-6 h-full overflow-y-auto">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">
              MCP 服务器
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              管理 Model Context Protocol 服务器配置
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => openEditor(false)}
              className="flex items-center gap-2 px-4 py-2 border border-gray-300 dark:border-gray-700 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-sm font-medium transition-colors"
            >
              <Pencil size={14} />
              编辑
            </button>
            <button
              onClick={() => openEditor(true)}
              className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-lg hover:bg-violet-700 text-sm font-medium transition-colors"
            >
              <Plus size={16} />
              添加
            </button>
          </div>
        </div>

        {/* Server List */}
        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="animate-spin text-violet-500" />
          </div>
        ) : servers.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-400">
            <p className="text-sm mb-4">暂无 MCP 服务器配置</p>
            <button
              onClick={() => openEditor(true)}
              className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-lg hover:bg-violet-700 text-sm font-medium"
            >
              <Plus size={16} />
              添加服务器
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {servers.map(([id, server]) => (
              <div
                key={id}
                className="group p-4 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:border-violet-300 dark:hover:border-violet-700 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-gray-800 dark:text-gray-200">
                      {server.name || id}
                    </h3>
                    {server.command && (
                      <p className="text-xs text-gray-500 mt-1 font-mono truncate">
                        {server.command}{" "}
                        {server.args?.join(" ")}
                      </p>
                    )}
                    {server.url && (
                      <p className="text-xs text-gray-500 mt-1 font-mono truncate">
                        {server.url}
                      </p>
                    )}
                    <div className="mt-2">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
                          server.type === "sse"
                            ? "bg-green-100 dark:bg-green-900/30 text-green-700 dark:text-green-400"
                            : "bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400"
                        }`}
                      >
                        {(server.type || "stdio").toUpperCase()}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    {/* Toggle */}
                    <button
                      onClick={() => toggleServer(id, !server.isActive)}
                      className={`relative w-11 h-6 rounded-full transition-colors ${
                        server.isActive !== false
                          ? "bg-violet-600"
                          : "bg-gray-300 dark:bg-gray-600"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                          server.isActive !== false ? "translate-x-5" : ""
                        }`}
                      />
                    </button>
                    {/* Delete */}
                    <button
                      onClick={() => deleteServer(id)}
                      className="p-1.5 rounded-md opacity-0 group-hover:opacity-100 hover:bg-red-50 dark:hover:bg-red-900/20 text-gray-400 hover:text-red-500 transition-all"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* JSON Editor Modal */}
        {showEditor && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-3xl max-h-[85vh] flex flex-col shadow-xl">
              <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-800">
                <h3 className="font-semibold text-gray-800 dark:text-gray-100">
                  编辑 JSON
                </h3>
                <button onClick={() => setShowEditor(false)}>
                  <X size={18} className="text-gray-400 hover:text-gray-600" />
                </button>
              </div>
              <div className="flex-1 overflow-hidden p-4">
                <textarea
                  value={editorJson}
                  onChange={(e) => {
                    setEditorJson(e.target.value);
                    setJsonError("");
                  }}
                  spellCheck={false}
                  className="w-full h-[50vh] px-4 py-3 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm font-mono resize-none focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent"
                />
                {jsonError && (
                  <p className="mt-2 text-sm text-red-500">{jsonError}</p>
                )}
                <p className="mt-2 text-xs text-gray-400">
                  编辑 MCP 服务器配置的 JSON 表示。保存前请确保格式正确
                </p>
              </div>
              <div className="flex justify-end gap-3 p-4 border-t border-gray-200 dark:border-gray-800">
                <button
                  onClick={() => setShowEditor(false)}
                  className="px-4 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={handleSave}
                  className="px-4 py-2 text-sm rounded-lg bg-violet-600 text-white hover:bg-violet-700 font-medium transition-colors"
                >
                  确定
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
