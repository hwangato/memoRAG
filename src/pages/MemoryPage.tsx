import { useEffect, useState } from "react";
import { Plus, Trash2, Pencil, Brain, Check, X } from "lucide-react";
import { useMemoryStore } from "../stores/memoryStore";

const MEMORY_TYPES = [
  { value: "preference", label: "偏好", color: "text-blue-500" },
  { value: "fact", label: "事实", color: "text-green-500" },
  { value: "instruction", label: "指令", color: "text-orange-500" },
];

export default function MemoryPage() {
  const { memories, loading, filter, fetchAll, create, update, remove, setFilter } =
    useMemoryStore();
  const [showCreate, setShowCreate] = useState(false);
  const [newType, setNewType] = useState("fact");
  const [newContent, setNewContent] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleCreate = async () => {
    if (!newContent.trim()) return;
    await create(newType, newContent.trim(), "manual");
    setNewContent("");
    setShowCreate(false);
  };

  const handleUpdate = async (id: string) => {
    if (!editContent.trim()) return;
    await update(id, editContent.trim());
    setEditingId(null);
  };

  return (
    <div className="p-6 h-full overflow-y-auto">
      <div className="max-w-3xl mx-auto">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">
              记忆
            </h1>
            <p className="text-sm text-gray-500 mt-1">
              AI 的跨对话记忆，影响所有对话的回答方式
            </p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-lg hover:bg-violet-700 text-sm font-medium"
          >
            <Plus size={16} />
            添加记忆
          </button>
        </div>

        {/* Filters */}
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setFilter(null)}
            className={`px-3 py-1.5 text-xs rounded-full border transition-colors ${
              !filter
                ? "border-violet-500 bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300"
                : "border-gray-300 dark:border-gray-700 text-gray-500"
            }`}
          >
            全部 ({memories.length})
          </button>
          {MEMORY_TYPES.map((t) => (
            <button
              key={t.value}
              onClick={() => setFilter(t.value)}
              className={`px-3 py-1.5 text-xs rounded-full border transition-colors ${
                filter === t.value
                  ? "border-violet-500 bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300"
                  : "border-gray-300 dark:border-gray-700 text-gray-500"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Create Form */}
        {showCreate && (
          <div className="mb-4 p-4 rounded-xl border border-violet-200 dark:border-violet-800 bg-violet-50/50 dark:bg-violet-900/10">
            <div className="space-y-3">
              <div className="flex gap-2">
                {MEMORY_TYPES.map((t) => (
                  <button
                    key={t.value}
                    onClick={() => setNewType(t.value)}
                    className={`px-3 py-1.5 text-xs rounded-full border ${
                      newType === t.value
                        ? "border-violet-500 bg-violet-100 dark:bg-violet-900/40 text-violet-700"
                        : "border-gray-300 dark:border-gray-700"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <textarea
                value={newContent}
                onChange={(e) => setNewContent(e.target.value)}
                placeholder="记忆内容，例如：我是前端开发者"
                rows={2}
                className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 text-sm resize-none"
                autoFocus
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-1.5 text-sm rounded-lg border border-gray-300 dark:border-gray-700"
                >
                  取消
                </button>
                <button
                  onClick={handleCreate}
                  disabled={!newContent.trim()}
                  className="px-4 py-1.5 text-sm rounded-lg bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-40"
                >
                  保存
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Memory List */}
        {loading ? (
          <div className="flex justify-center py-10">
            <div className="animate-spin w-6 h-6 border-2 border-violet-600 border-t-transparent rounded-full" />
          </div>
        ) : memories.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-400">
            <Brain size={48} strokeWidth={1} />
            <p className="mt-4 text-sm">暂无记忆</p>
            <p className="text-xs mt-1">
              添加记忆帮助 AI 更好地了解你的偏好
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {memories.map((mem) => {
              const typeInfo = MEMORY_TYPES.find(
                (t) => t.value === mem.memory_type
              );
              const isEditing = editingId === mem.id;

              return (
                <div
                  key={mem.id}
                  className="group p-3 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900"
                >
                  {isEditing ? (
                    <div className="flex items-start gap-2">
                      <textarea
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="flex-1 px-2 py-1 rounded border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm resize-none"
                        rows={2}
                        autoFocus
                      />
                      <button
                        onClick={() => handleUpdate(mem.id)}
                        className="p-1.5 text-green-500 hover:bg-green-50 dark:hover:bg-green-900/20 rounded"
                      >
                        <Check size={14} />
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="p-1.5 text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-start gap-3">
                      <span
                        className={`text-xs font-medium px-2 py-0.5 rounded-full ${
                          typeInfo?.color || "text-gray-500"
                        } bg-gray-100 dark:bg-gray-800`}
                      >
                        {typeInfo?.label || mem.memory_type}
                      </span>
                      <p className="flex-1 text-sm text-gray-700 dark:text-gray-300">
                        {mem.content}
                      </p>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={() => {
                            setEditingId(mem.id);
                            setEditContent(mem.content);
                          }}
                          className="p-1.5 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-400"
                        >
                          <Pencil size={12} />
                        </button>
                        <button
                          onClick={() => remove(mem.id)}
                          className="p-1.5 rounded hover:bg-red-50 dark:hover:bg-red-900/20 text-gray-400 hover:text-red-500"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  )}
                  {!isEditing && (
                    <div className="mt-1.5 flex gap-3 text-xs text-gray-400 ml-[52px]">
                      <span>
                        引用 {mem.access_count} 次
                      </span>
                      <span>
                        {new Date(mem.created_at).toLocaleDateString("zh-CN")}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
