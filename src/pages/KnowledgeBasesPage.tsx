import { useEffect, useState } from "react";
import { Plus, Trash2, FileText } from "lucide-react";
import { useKnowledgeBaseStore } from "../stores/knowledgeBaseStore";
import type { KnowledgeBase } from "../types";

interface Props {
  onSelectKb?: (kb: KnowledgeBase) => void;
}

export default function KnowledgeBasesPage({ onSelectKb }: Props) {
  const { knowledgeBases, loading, fetchAll, create, remove } =
    useKnowledgeBaseStore();
  const [showCreate, setShowCreate] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleCreate = async () => {
    if (!name.trim()) return;
    await create(name.trim(), description.trim());
    setName("");
    setDescription("");
    setShowCreate(false);
  };

  const handleDelete = async (id: string, kbName: string) => {
    if (window.confirm(`确定删除知识库「${kbName}」？此操作不可恢复。`)) {
      await remove(id);
    }
  };

  return (
    <div className="p-6 h-full overflow-y-auto">
      <div className="max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">
              知识库
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
              管理你的本地知识库，导入文档进行智能问答
            </p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-lg hover:bg-violet-700 transition-colors text-sm font-medium"
          >
            <Plus size={16} />
            创建知识库
          </button>
        </div>

        {/* Create Dialog */}
        {showCreate && (
          <div className="mb-6 p-4 rounded-xl border border-violet-200 dark:border-violet-800 bg-violet-50/50 dark:bg-violet-900/10">
            <h3 className="text-sm font-medium mb-3">创建新知识库</h3>
            <div className="space-y-3">
              <input
                type="text"
                placeholder="知识库名称"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500"
                autoFocus
                onKeyDown={(e) => e.key === "Enter" && handleCreate()}
              />
              <textarea
                placeholder="描述（可选）"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={2}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 resize-none"
              />
              <div className="flex gap-2 justify-end">
                <button
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-1.5 text-sm rounded-lg border border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800"
                >
                  取消
                </button>
                <button
                  onClick={handleCreate}
                  disabled={!name.trim()}
                  className="px-4 py-1.5 text-sm rounded-lg bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-40"
                >
                  创建
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Knowledge Base Grid */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin w-8 h-8 border-2 border-violet-600 border-t-transparent rounded-full" />
          </div>
        ) : knowledgeBases.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-400">
            <FileText size={48} strokeWidth={1} />
            <p className="mt-4 text-sm">还没有知识库，点击上方按钮创建</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {knowledgeBases.map((kb) => (
              <div
                key={kb.id}
                onClick={() => onSelectKb?.(kb)}
                className="group p-4 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:border-violet-300 dark:hover:border-violet-700 hover:shadow-sm transition-all cursor-pointer"
              >
                <div className="flex items-start justify-between">
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center text-lg"
                    style={{ backgroundColor: kb.color + "20" }}
                  >
                    {kb.icon}
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(kb.id, kb.name);
                    }}
                    className="p-1.5 rounded-md opacity-0 group-hover:opacity-100 hover:bg-red-50 dark:hover:bg-red-900/20 text-gray-400 hover:text-red-500 transition-all"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
                <h3 className="mt-3 font-semibold text-gray-800 dark:text-gray-200">
                  {kb.name}
                </h3>
                {kb.description && (
                  <p className="mt-1 text-xs text-gray-500 dark:text-gray-400 line-clamp-2">
                    {kb.description}
                  </p>
                )}
                <div className="mt-3 flex items-center gap-3 text-xs text-gray-400">
                  <span>{kb.document_count} 篇文档</span>
                  <span>
                    {new Date(kb.updated_at).toLocaleDateString("zh-CN")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
