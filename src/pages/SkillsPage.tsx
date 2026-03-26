import { useEffect, useState } from "react";
import { Download, FolderUp, Trash2, Loader2, X } from "lucide-react";
import { open } from "@tauri-apps/plugin-dialog";
import { useSkillFsStore } from "../stores/skillFsStore";

export default function SkillsPage() {
  const { skills, loading, fetchAll, importFromUrl, uploadFolder, toggle, remove } =
    useSkillFsStore();
  const [showImport, setShowImport] = useState(false);
  const [importUrl, setImportUrl] = useState("");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState("");

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleImport = async () => {
    if (!importUrl.trim() || importing) return;
    setImporting(true);
    setImportError("");
    try {
      await importFromUrl(importUrl.trim());
      setShowImport(false);
      setImportUrl("");
    } catch (e) {
      setImportError("导入失败: " + String(e));
    }
    setImporting(false);
  };

  const handleUploadFolder = async () => {
    try {
      const selected = await open({ directory: true, multiple: false });
      if (!selected) return;
      await uploadFolder(selected as string);
    } catch (e) {
      console.error("上传文件夹失败:", e);
    }
  };

  const handleDelete = async (name: string) => {
    try {
      await remove(name);
    } catch (e) {
      console.error("删除失败:", e);
    }
  };

  return (
    <div className="p-6 h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">
              技能
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              管理已安装的技能插件
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setShowImport(true);
                setImportUrl("");
                setImportError("");
              }}
              className="flex items-center gap-2 px-4 py-2 border border-violet-300 dark:border-violet-700 text-violet-600 dark:text-violet-400 rounded-lg hover:bg-violet-50 dark:hover:bg-violet-900/20 text-sm font-medium transition-colors"
            >
              <Download size={16} />
              导入技能
            </button>
            <button
              onClick={handleUploadFolder}
              className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-lg hover:bg-violet-700 text-sm font-medium transition-colors"
            >
              <FolderUp size={16} />
              上传本地文件夹
            </button>
          </div>
        </div>

        {/* Skills Grid */}
        {loading ? (
          <div className="flex justify-center py-10">
            <Loader2 className="animate-spin text-violet-500" />
          </div>
        ) : skills.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-400">
            <p className="text-sm mb-4">暂无已安装的技能</p>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setShowImport(true);
                  setImportUrl("");
                  setImportError("");
                }}
                className="flex items-center gap-2 px-4 py-2 border border-violet-300 text-violet-600 rounded-lg hover:bg-violet-50 text-sm font-medium"
              >
                <Download size={16} />
                导入技能
              </button>
              <button
                onClick={handleUploadFolder}
                className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-lg hover:bg-violet-700 text-sm font-medium"
              >
                <FolderUp size={16} />
                上传本地文件夹
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {skills.map((skill) => (
              <div
                key={skill.name}
                className="group p-4 rounded-xl border border-violet-200 dark:border-violet-800/50 bg-white dark:bg-gray-900 hover:border-violet-400 dark:hover:border-violet-600 transition-colors"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">
                      {skill.icon || "🔧"}
                    </span>
                    <div>
                      <h3 className="font-semibold text-gray-800 dark:text-gray-200 text-sm">
                        {skill.display_name || skill.name}
                      </h3>
                      {skill.version && (
                        <span className="text-xs text-gray-400">
                          v{skill.version}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-medium ${
                        skill.enabled
                          ? "text-green-600 dark:text-green-400"
                          : "text-gray-400"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          skill.enabled
                            ? "bg-green-500"
                            : "bg-gray-400"
                        }`}
                      />
                      {skill.enabled ? "已启用" : "已禁用"}
                    </span>
                  </div>
                </div>

                {skill.description && (
                  <p className="text-xs text-gray-500 mb-3 line-clamp-2">
                    {skill.description}
                  </p>
                )}

                {skill.author && (
                  <p className="text-xs text-gray-400 mb-2">
                    作者: {skill.author}
                  </p>
                )}

                {skill.runtime && (
                  <p className="text-xs text-gray-400 mb-2">
                    运行时: <span className="font-mono">{skill.runtime}</span>
                  </p>
                )}

                <p className="text-xs text-gray-400 mb-3 truncate font-mono" title={skill.path}>
                  {skill.path}
                </p>

                <div className="flex items-center justify-between pt-2 border-t border-gray-100 dark:border-gray-800">
                  <button
                    onClick={() => toggle(skill.name, !skill.enabled)}
                    className={`text-xs font-medium transition-colors ${
                      skill.enabled
                        ? "text-orange-500 hover:text-orange-600"
                        : "text-green-500 hover:text-green-600"
                    }`}
                  >
                    {skill.enabled ? "禁用" : "启用"}
                  </button>
                  <button
                    onClick={() => handleDelete(skill.name)}
                    className="p-1 rounded opacity-0 group-hover:opacity-100 hover:bg-red-50 dark:hover:bg-red-900/20 text-gray-400 hover:text-red-500 transition-all"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Import Modal */}
        {showImport && (
          <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-gray-900 rounded-2xl w-full max-w-lg shadow-xl">
              <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-800">
                <h3 className="font-semibold text-gray-800 dark:text-gray-100">
                  导入技能
                </h3>
                <button onClick={() => setShowImport(false)}>
                  <X size={18} className="text-gray-400 hover:text-gray-600" />
                </button>
              </div>
              <div className="p-4 space-y-4">
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                    当前支持的技能 URL 来源：
                  </p>
                  <ul className="text-xs text-gray-400 space-y-1 ml-4 list-disc">
                    <li>https://github.com/</li>
                    <li>https://gitlab.com/</li>
                  </ul>
                </div>
                <div>
                  <p className="text-sm text-gray-600 dark:text-gray-400 mb-2">
                    URL 示例：
                  </p>
                  <ul className="text-xs text-gray-400 space-y-1 ml-4 list-disc">
                    <li>https://github.com/user/skill-plugin</li>
                    <li>https://github.com/user/skill-plugin.git</li>
                  </ul>
                </div>
                <input
                  type="text"
                  value={importUrl}
                  onChange={(e) => {
                    setImportUrl(e.target.value);
                    setImportError("");
                  }}
                  placeholder="输入技能URL"
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent"
                />
                {importError && (
                  <p className="text-sm text-red-500">{importError}</p>
                )}
              </div>
              <div className="flex justify-end gap-3 p-4 border-t border-gray-200 dark:border-gray-800">
                <button
                  onClick={() => setShowImport(false)}
                  className="px-4 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={handleImport}
                  disabled={!importUrl.trim() || importing}
                  className="flex items-center gap-2 px-4 py-2 text-sm rounded-lg bg-violet-600 text-white hover:bg-violet-700 font-medium disabled:opacity-40 transition-colors"
                >
                  {importing && <Loader2 size={14} className="animate-spin" />}
                  导入技能
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
