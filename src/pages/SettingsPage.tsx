import { useEffect, useState } from "react";
import { checkHealth, getConfig, saveConfig } from "../api/commands";
import type { HealthStatus, AppConfig } from "../types";
import { useAppStore } from "../stores/appStore";
import { Loader2, Save, RefreshCw } from "lucide-react";

export default function SettingsPage() {
  const { darkMode, toggleDarkMode } = useAppStore();
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [saving, setSaving] = useState(false);
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [h, c] = await Promise.all([checkHealth(), getConfig()]);
      setHealth(h);
      setConfig(c);
    } catch (e) {
      console.error(e);
    }
  };

  const handleSave = async () => {
    if (!config) return;
    setSaving(true);
    try {
      await saveConfig(config);
    } catch (e) {
      console.error(e);
    }
    setSaving(false);
  };

  const handleCheckHealth = async () => {
    setChecking(true);
    try {
      const h = await checkHealth();
      setHealth(h);
    } catch (e) {
      console.error(e);
    }
    setChecking(false);
  };

  return (
    <div className="p-6 h-full overflow-y-auto">
      <div className="max-w-2xl mx-auto space-y-6">
        <h1 className="text-2xl font-bold text-gray-800 dark:text-gray-100">
          设置
        </h1>

        {/* System Status */}
        <section className="p-4 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-semibold">系统状态</h2>
            <button
              onClick={handleCheckHealth}
              disabled={checking}
              className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-violet-600"
            >
              <RefreshCw
                size={12}
                className={checking ? "animate-spin" : ""}
              />
              刷新
            </button>
          </div>
          {health ? (
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">版本</span>
                <span>v{health.version}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">数据库</span>
                <span
                  className={
                    health.db_connected ? "text-green-500" : "text-red-500"
                  }
                >
                  {health.db_connected ? "已连接" : "未连接"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">MLX 服务</span>
                <span
                  className={
                    health.mlx_connected ? "text-green-500" : "text-red-500"
                  }
                >
                  {health.mlx_connected ? "已连接" : "未连接"}
                </span>
              </div>
            </div>
          ) : (
            <div className="flex justify-center py-4">
              <Loader2 size={20} className="animate-spin text-gray-400" />
            </div>
          )}
        </section>

        {/* MLX Config */}
        {config && (
          <section className="p-4 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
            <h2 className="font-semibold mb-3">MLX 推理服务</h2>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  服务地址
                </label>
                <input
                  type="text"
                  value={config.mlx_base_url}
                  onChange={(e) =>
                    setConfig({ ...config, mlx_base_url: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  API Key
                </label>
                <input
                  type="password"
                  value={config.mlx_api_key}
                  onChange={(e) =>
                    setConfig({ ...config, mlx_api_key: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  对话模型
                </label>
                <input
                  type="text"
                  value={config.chat_model}
                  onChange={(e) =>
                    setConfig({ ...config, chat_model: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  向量化模型
                </label>
                <input
                  type="text"
                  value={config.embedding_model}
                  onChange={(e) =>
                    setConfig({ ...config, embedding_model: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  OCR 模型
                </label>
                <input
                  type="text"
                  value={config.ocr_model}
                  onChange={(e) =>
                    setConfig({ ...config, ocr_model: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm font-mono"
                />
              </div>
            </div>
          </section>
        )}

        {/* RAG Config */}
        {config && (
          <section className="p-4 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
            <h2 className="font-semibold mb-3">检索参数</h2>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  Top-K
                </label>
                <input
                  type="number"
                  value={config.top_k}
                  onChange={(e) =>
                    setConfig({ ...config, top_k: parseInt(e.target.value) || 5 })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  相似度阈值
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={config.similarity_threshold}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      similarity_threshold: parseFloat(e.target.value) || 0.3,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs text-gray-500 mb-1">
                  上下文 Tokens
                </label>
                <input
                  type="number"
                  value={config.max_context_tokens}
                  onChange={(e) =>
                    setConfig({
                      ...config,
                      max_context_tokens:
                        parseInt(e.target.value) || 4096,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-sm"
                />
              </div>
            </div>
          </section>
        )}

        {/* Save Button */}
        {config && (
          <button
            onClick={handleSave}
            disabled={saving}
            className="flex items-center gap-2 px-5 py-2.5 bg-violet-600 text-white rounded-lg hover:bg-violet-700 disabled:opacity-50 text-sm font-medium"
          >
            {saving ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Save size={16} />
            )}
            保存设置
          </button>
        )}

        {/* Appearance */}
        <section className="p-4 rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900">
          <h2 className="font-semibold mb-3">外观</h2>
          <div className="flex items-center justify-between">
            <span className="text-sm text-gray-600 dark:text-gray-400">
              深色模式
            </span>
            <button
              onClick={toggleDarkMode}
              className={`relative w-11 h-6 rounded-full transition-colors ${
                darkMode ? "bg-violet-600" : "bg-gray-300"
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${
                  darkMode ? "translate-x-5" : ""
                }`}
              />
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
