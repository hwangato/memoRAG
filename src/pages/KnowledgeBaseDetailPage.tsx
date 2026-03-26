import { useEffect, useCallback, useState } from "react";
import {
  ArrowLeft,
  Upload,
  Trash2,
  FileText,
  FileType,
  File,
  CheckCircle2,
  XCircle,
  Loader2,
} from "lucide-react";
import { open } from "@tauri-apps/plugin-dialog";
import { useDocumentStore } from "../stores/documentStore";
import { useKnowledgeBaseStore } from "../stores/knowledgeBaseStore";
import type { KnowledgeBase, Document } from "../types";

const FILE_EXTENSIONS = [
  "md",
  "markdown",
  "txt",
  "pdf",
  "docx",
  "pptx",
  "png",
  "jpg",
  "jpeg",
];

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function fileTypeIcon(fileType: string) {
  switch (fileType) {
    case "pdf":
      return <FileType size={18} className="text-red-500" />;
    case "markdown":
      return <FileText size={18} className="text-blue-500" />;
    default:
      return <File size={18} className="text-gray-500" />;
  }
}

function statusBadge(status: string) {
  switch (status) {
    case "completed":
      return (
        <span className="inline-flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
          <CheckCircle2 size={12} />
          已完成
        </span>
      );
    case "failed":
      return (
        <span className="inline-flex items-center gap-1 text-xs text-red-500">
          <XCircle size={12} />
          失败
        </span>
      );
    case "processing":
      return (
        <span className="inline-flex items-center gap-1 text-xs text-yellow-600 dark:text-yellow-400">
          <Loader2 size={12} className="animate-spin" />
          处理中
        </span>
      );
    default:
      return (
        <span className="text-xs text-gray-400">
          待处理
        </span>
      );
  }
}

interface Props {
  kb: KnowledgeBase;
  onBack: () => void;
}

export default function KnowledgeBaseDetailPage({ kb, onBack }: Props) {
  const { documents, loading, importing, fetchByKb, importFiles, remove } =
    useDocumentStore();
  const { fetchAll: refreshKbList } = useKnowledgeBaseStore();
  const [selectedDoc, setSelectedDoc] = useState<Document | null>(null);

  useEffect(() => {
    fetchByKb(kb.id);
  }, [kb.id, fetchByKb]);

  const handleImport = useCallback(async () => {
    const selected = await open({
      multiple: true,
      filters: [
        {
          name: "Documents",
          extensions: FILE_EXTENSIONS,
        },
      ],
    });

    if (!selected) return;

    const paths = Array.isArray(selected) ? selected : [selected];
    if (paths.length === 0) return;

    await importFiles(kb.id, paths);
    refreshKbList();
  }, [kb.id, importFiles, refreshKbList]);

  const handleDelete = async (doc: Document) => {
    if (!window.confirm(`确定删除「${doc.file_name}」？`)) return;
    await remove(doc.id);
    refreshKbList();
    if (selectedDoc?.id === doc.id) setSelectedDoc(null);
  };

  return (
    <div className="flex h-full">
      {/* Document List */}
      <div
        className={`flex flex-col ${selectedDoc ? "w-1/2 border-r border-gray-200 dark:border-gray-800" : "w-full"}`}
      >
        {/* Header */}
        <div className="flex items-center gap-3 p-4 border-b border-gray-200 dark:border-gray-800">
          <button
            onClick={onBack}
            className="p-1.5 rounded-md hover:bg-gray-200 dark:hover:bg-gray-800 text-gray-500"
          >
            <ArrowLeft size={18} />
          </button>
          <div className="flex-1 min-w-0">
            <h1 className="text-lg font-bold text-gray-800 dark:text-gray-100 truncate">
              {kb.icon} {kb.name}
            </h1>
            {kb.description && (
              <p className="text-xs text-gray-500 truncate">{kb.description}</p>
            )}
          </div>
          <button
            onClick={handleImport}
            disabled={importing}
            className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-lg hover:bg-violet-700 disabled:opacity-50 transition-colors text-sm font-medium"
          >
            {importing ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Upload size={16} />
            )}
            {importing ? "导入中..." : "导入文档"}
          </button>
        </div>

        {/* Document List */}
        <div className="flex-1 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <Loader2 size={24} className="animate-spin text-violet-500" />
            </div>
          ) : documents.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-gray-400">
              <FileText size={48} strokeWidth={1} />
              <p className="mt-4 text-sm">暂无文档</p>
              <p className="text-xs mt-1">
                支持 Markdown、PDF、TXT 等格式
              </p>
              <button
                onClick={handleImport}
                className="mt-4 px-4 py-2 text-sm text-violet-600 border border-violet-300 dark:border-violet-700 rounded-lg hover:bg-violet-50 dark:hover:bg-violet-900/20"
              >
                导入文档
              </button>
            </div>
          ) : (
            <div className="divide-y divide-gray-100 dark:divide-gray-800">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  onClick={() => setSelectedDoc(doc)}
                  className={`group flex items-center gap-3 px-4 py-3 cursor-pointer transition-colors ${
                    selectedDoc?.id === doc.id
                      ? "bg-violet-50 dark:bg-violet-900/20"
                      : "hover:bg-gray-50 dark:hover:bg-gray-900/50"
                  }`}
                >
                  {fileTypeIcon(doc.file_type)}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800 dark:text-gray-200 truncate">
                      {doc.file_name}
                    </p>
                    <div className="flex items-center gap-3 mt-0.5">
                      <span className="text-xs text-gray-400">
                        {formatFileSize(doc.file_size)}
                      </span>
                      <span className="text-xs text-gray-400">
                        {doc.file_type}
                      </span>
                      {statusBadge(doc.status)}
                    </div>
                  </div>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDelete(doc);
                    }}
                    className="p-1.5 rounded-md opacity-0 group-hover:opacity-100 hover:bg-red-50 dark:hover:bg-red-900/20 text-gray-400 hover:text-red-500 transition-all"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Document Preview */}
      {selectedDoc && (
        <div className="w-1/2 flex flex-col">
          <div className="flex items-center justify-between p-4 border-b border-gray-200 dark:border-gray-800">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-200 truncate">
                {selectedDoc.file_name}
              </h2>
              <div className="flex items-center gap-2 mt-0.5">
                <span className="text-xs text-gray-400">
                  {formatFileSize(selectedDoc.file_size)}
                </span>
                {statusBadge(selectedDoc.status)}
              </div>
            </div>
            <button
              onClick={() => setSelectedDoc(null)}
              className="text-xs text-gray-400 hover:text-gray-600 px-2 py-1"
            >
              关闭
            </button>
          </div>
          <div className="flex-1 overflow-y-auto p-4">
            {selectedDoc.content ? (
              <pre className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap break-words font-mono leading-relaxed">
                {selectedDoc.content}
              </pre>
            ) : (
              <div className="flex items-center justify-center h-full text-gray-400 text-sm">
                {selectedDoc.status === "failed"
                  ? "文档解析失败"
                  : "暂无内容"}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
