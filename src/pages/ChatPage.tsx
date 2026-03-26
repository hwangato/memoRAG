import { useEffect, useRef, useState, useCallback } from "react";
import {
  Send,
  Database,
  Globe,
  Loader2,
  FileText,
  ChevronDown,
  X,
} from "lucide-react";
import { listen } from "@tauri-apps/api/event";
import { useConversationStore } from "../stores/conversationStore";
import { useKnowledgeBaseStore } from "../stores/knowledgeBaseStore";
import type { StreamChunk, StreamDone, Citation } from "../types";

export default function ChatPage() {
  const [input, setInput] = useState("");
  const [selectedKbIds, setSelectedKbIds] = useState<string[]>([]);
  const [webSearch, setWebSearch] = useState(false);
  const [showKbPicker, setShowKbPicker] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const {
    messages,
    streaming,
    streamingContent,
    currentConversation,
    sendMessage,
    appendStreamChunk,
    finishStream,
    setStreaming,
  } = useConversationStore();

  const { knowledgeBases, fetchAll: fetchKbs } = useKnowledgeBaseStore();

  useEffect(() => {
    fetchKbs();
  }, [fetchKbs]);

  // Listen for streaming events
  useEffect(() => {
    let unlisten1: (() => void) | undefined;
    let unlisten2: (() => void) | undefined;

    const setup = async () => {
      unlisten1 = await listen<StreamChunk>("chat-stream-chunk", (event) => {
        appendStreamChunk(event.payload.content);
      });
      unlisten2 = await listen<StreamDone>("chat-stream-done", (event) => {
        finishStream(
          event.payload.message_id,
          event.payload.full_content,
          event.payload.citations
        );
      });
    };
    setup();

    return () => {
      unlisten1?.();
      unlisten2?.();
    };
  }, [appendStreamChunk, finishStream]);

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, streamingContent]);

  const handleSend = useCallback(async () => {
    const text = input.trim();
    if (!text || streaming) return;
    setInput("");
    setError(null);

    try {
      await sendMessage(text, selectedKbIds, webSearch);
    } catch (e) {
      setError(String(e));
      setStreaming(false);
    }
  }, [input, streaming, selectedKbIds, webSearch, sendMessage, setStreaming]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height =
        Math.min(textareaRef.current.scrollHeight, 150) + "px";
    }
  }, [input]);

  const parseCitations = (citationsStr: string): Citation[] => {
    try {
      return JSON.parse(citationsStr);
    } catch {
      return [];
    }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Messages */}
      <div className="flex-1 overflow-y-auto">
        {messages.length === 0 && !streaming ? (
          <div className="flex items-center justify-center h-full">
            <div className="text-center space-y-4 max-w-md">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-violet-100 dark:bg-violet-900/30">
                <Send
                  size={32}
                  className="text-violet-600 dark:text-violet-400"
                />
              </div>
              <h2 className="text-xl font-semibold text-gray-800 dark:text-gray-200">
                开始对话
              </h2>
              <p className="text-sm text-gray-500">
                选择知识库后开始提问，或直接与 AI 对话
              </p>
              {knowledgeBases.length > 0 && (
                <div className="flex flex-wrap gap-2 justify-center">
                  {knowledgeBases.slice(0, 5).map((kb) => (
                    <button
                      key={kb.id}
                      onClick={() => {
                        setSelectedKbIds((prev) =>
                          prev.includes(kb.id)
                            ? prev.filter((id) => id !== kb.id)
                            : [...prev, kb.id]
                        );
                      }}
                      className={`px-3 py-1.5 text-xs rounded-full border transition-colors ${
                        selectedKbIds.includes(kb.id)
                          ? "border-violet-500 bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300"
                          : "border-gray-300 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800"
                      }`}
                    >
                      {kb.icon} {kb.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="max-w-3xl mx-auto py-6 px-4 space-y-6">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[80%] rounded-2xl px-4 py-3 ${
                    msg.role === "user"
                      ? "bg-violet-600 text-white"
                      : "bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200"
                  }`}
                >
                  <div className="text-sm whitespace-pre-wrap break-words">
                    {msg.content}
                  </div>
                  {msg.role === "assistant" && (
                    <CitationList citations={parseCitations(msg.citations)} />
                  )}
                </div>
              </div>
            ))}

            {/* Streaming message */}
            {streaming && (
              <div className="flex justify-start">
                <div className="max-w-[80%] rounded-2xl px-4 py-3 bg-gray-100 dark:bg-gray-800">
                  <div className="text-sm text-gray-800 dark:text-gray-200 whitespace-pre-wrap break-words">
                    {streamingContent || (
                      <span className="flex items-center gap-2 text-gray-400">
                        <Loader2 size={14} className="animate-spin" />
                        思考中...
                      </span>
                    )}
                  </div>
                </div>
              </div>
            )}

            {error && (
              <div className="mx-auto max-w-md p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-sm">
                {error}
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        )}
      </div>

      {/* Input Area */}
      <div className="border-t border-gray-200 dark:border-gray-800 p-4">
        <div className="max-w-3xl mx-auto">
          {/* Toolbar */}
          <div className="flex items-center gap-2 mb-2">
            {/* KB Picker */}
            <div className="relative">
              <button
                onClick={() => setShowKbPicker(!showKbPicker)}
                className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-full border transition-colors ${
                  selectedKbIds.length > 0
                    ? "border-violet-500 bg-violet-50 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300"
                    : "border-gray-300 dark:border-gray-700 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
                }`}
              >
                <Database size={12} />
                {selectedKbIds.length > 0
                  ? `${selectedKbIds.length} 个知识库`
                  : "选择知识库"}
                <ChevronDown size={12} />
              </button>

              {showKbPicker && (
                <div className="absolute bottom-full left-0 mb-1 w-64 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg z-10 py-1 max-h-60 overflow-y-auto">
                  {knowledgeBases.length === 0 ? (
                    <p className="px-3 py-2 text-xs text-gray-400">
                      暂无知识库
                    </p>
                  ) : (
                    knowledgeBases.map((kb) => (
                      <button
                        key={kb.id}
                        onClick={() => {
                          setSelectedKbIds((prev) =>
                            prev.includes(kb.id)
                              ? prev.filter((id) => id !== kb.id)
                              : [...prev, kb.id]
                          );
                        }}
                        className="w-full flex items-center gap-2 px-3 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800"
                      >
                        <span
                          className={`w-4 h-4 rounded border flex items-center justify-center text-xs ${
                            selectedKbIds.includes(kb.id)
                              ? "bg-violet-600 border-violet-600 text-white"
                              : "border-gray-300 dark:border-gray-600"
                          }`}
                        >
                          {selectedKbIds.includes(kb.id) ? "✓" : ""}
                        </span>
                        <span>
                          {kb.icon} {kb.name}
                        </span>
                        <span className="text-xs text-gray-400 ml-auto">
                          {kb.document_count}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Web Search Toggle */}
            <button
              onClick={() => setWebSearch(!webSearch)}
              className={`flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-full border transition-colors ${
                webSearch
                  ? "border-blue-500 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300"
                  : "border-gray-300 dark:border-gray-700 text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"
              }`}
            >
              <Globe size={12} />
              联网搜索
            </button>

            {/* Selected KB tags */}
            {selectedKbIds.length > 0 && (
              <div className="flex items-center gap-1 ml-2">
                {selectedKbIds.map((id) => {
                  const kb = knowledgeBases.find((k) => k.id === id);
                  if (!kb) return null;
                  return (
                    <span
                      key={id}
                      className="inline-flex items-center gap-1 px-2 py-0.5 bg-violet-100 dark:bg-violet-900/30 text-violet-700 dark:text-violet-300 text-xs rounded-full"
                    >
                      {kb.name}
                      <button
                        onClick={() =>
                          setSelectedKbIds((prev) =>
                            prev.filter((i) => i !== id)
                          )
                        }
                      >
                        <X size={10} />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}
          </div>

          {/* Input */}
          <div className="flex items-end gap-2">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              onClick={() => setShowKbPicker(false)}
              placeholder={
                selectedKbIds.length > 0
                  ? "基于知识库提问..."
                  : "输入你的问题..."
              }
              rows={1}
              className="flex-1 resize-none rounded-xl border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-900 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500 focus:border-transparent"
              disabled={streaming}
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || streaming}
              className="p-3 rounded-xl bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {streaming ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <Send size={18} />
              )}
            </button>
          </div>
          <div className="flex items-center gap-2 mt-1.5 text-xs text-gray-400">
            <span>Enter 发送 / Shift+Enter 换行</span>
            {currentConversation && (
              <span className="ml-auto">{currentConversation.title}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function CitationList({ citations }: { citations: Citation[] }) {
  const [expanded, setExpanded] = useState(false);

  if (!citations || citations.length === 0) return null;

  return (
    <div className="mt-2 pt-2 border-t border-gray-200 dark:border-gray-700">
      <button
        onClick={() => setExpanded(!expanded)}
        className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
      >
        <FileText size={12} />
        {citations.length} 个引用来源
        <ChevronDown
          size={12}
          className={`transition-transform ${expanded ? "rotate-180" : ""}`}
        />
      </button>
      {expanded && (
        <div className="mt-1.5 space-y-1.5">
          {citations.map((c, i) => (
            <div
              key={i}
              className="p-2 rounded-lg bg-gray-50 dark:bg-gray-900 text-xs"
            >
              <div className="font-medium text-gray-700 dark:text-gray-300">
                {c.document_name}
                <span className="ml-2 text-gray-400">
                  相关度: {(c.score * 100).toFixed(0)}%
                </span>
              </div>
              <p className="mt-0.5 text-gray-500 line-clamp-2">
                {c.content_preview}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
