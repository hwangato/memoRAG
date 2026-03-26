# memoRAG

一款本地优先的 AI 知识库桌面应用，基于 Tauri 构建，支持 RAG 检索增强生成、MCP 工具协议和可扩展技能插件系统。所有数据存储在本地，完全离线运行，保障隐私安全。

## 功能特性

- **知识库管理** — 导入 PDF、DOCX、PPTX、Markdown、TXT 等文档，自动分块并生成向量嵌入
- **RAG 对话** — 基于知识库内容进行智能问答，支持流式响应和引用溯源
- **Web 搜索** — 可选集成 DuckDuckGo 搜索，增强回答质量
- **记忆系统** — 自动记录用户偏好、事实和指令，持续优化对话体验
- **MCP 服务器** — 支持 Model Context Protocol，通过 JSON 配置接入外部工具（stdio / SSE）
- **技能插件** — Sidecar 插件架构，支持从 Git 导入或本地上传技能，独立进程运行
- **OCR 识别** — 支持图片文字识别
- **深色模式** — 自适应系统主题

## 技术栈

| 层 | 技术 |
|---|---|
| 桌面框架 | Tauri v2 |
| 前端 | React 18 + TypeScript + Tailwind CSS v4 |
| 状态管理 | Zustand v5 |
| 后端 | Rust (Edition 2021) |
| 数据库 | SQLite (rusqlite, WAL 模式) |
| 向量存储 | SQLite BLOB (f32 向量) |
| LLM 推理 | MLX 本地模型 (OpenAI 兼容 API) |
| 文档解析 | pdf-extract, quick-xml, zip |

## 默认模型

| 用途 | 模型 |
|---|---|
| 对话 | Qwen3.5-9B-MLX-4bit |
| 向量化 | Qwen3-Embedding-0.6B |
| OCR | DeepSeek-OCR-8bit |

## 前置要求

- [Node.js](https://nodejs.org/) >= 18
- [pnpm](https://pnpm.io/)
- [Rust](https://www.rust-lang.org/tools/install)
- [MLX 推理服务](https://github.com/ml-explore/mlx) — 本地运行 LLM 所需

## 快速开始

```bash
# 安装依赖
pnpm install

# 开发模式运行
pnpm tauri dev

# 构建生产版本
pnpm tauri build
```

确保 MLX 推理服务运行在 `http://localhost:8000`（可在设置页修改）。

## 项目结构

```
memoRAG/
├── src/                          # React 前端
│   ├── api/                      # Tauri IPC 调用封装
│   ├── components/               # UI 组件
│   ├── pages/                    # 页面视图
│   ├── stores/                   # Zustand 状态管理
│   └── types/                    # TypeScript 类型定义
├── src-tauri/                    # Rust 后端
│   ├── src/
│   │   ├── commands/             # Tauri 命令处理
│   │   │   ├── conversation.rs   # 对话与 RAG
│   │   │   ├── document.rs       # 文档导入与处理
│   │   │   ├── knowledge_base.rs # 知识库 CRUD
│   │   │   ├── memory.rs         # 记忆管理
│   │   │   ├── mcp.rs            # MCP 服务器配置
│   │   │   └── skill_fs.rs       # 技能插件管理
│   │   ├── chunker.rs            # 文本分块
│   │   ├── config.rs             # 应用配置
│   │   ├── database.rs           # SQLite 初始化与迁移
│   │   ├── mlx_client.rs         # LLM 客户端
│   │   ├── parser.rs             # 文件解析器
│   │   └── search.rs             # Web 搜索
│   └── tauri.conf.json           # Tauri 配置
└── package.json
```

## MCP 配置

MCP 服务器配置存储在 `~/.memorag/mcp.json`，支持通过应用内 JSON 编辑器管理：

```json
{
  "mcpServers": {
    "fetch": {
      "name": "fetch",
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "@anthropic/mcp-server-fetch"],
      "isActive": true
    }
  }
}
```

## 技能插件

技能插件存储在 `~/.memorag/skills/`，每个技能为独立文件夹，包含 `plugin.json` 描述文件：

```json
{
  "schema_version": "1.0",
  "name": "my-skill",
  "display_name": "My Skill",
  "description": "技能描述",
  "version": "1.0.0",
  "author": "作者",
  "runtime": "node",
  "entry": "dist/index.js",
  "permissions": ["rag.read", "llm.generate"],
  "tools": [],
  "sandbox": {
    "network": false,
    "filesystem": "read-only"
  }
}
```

支持两种安装方式：
- **Git 导入** — 输入 Git 仓库 URL，自动克隆
- **本地上传** — 选择本地文件夹，复制到插件目录

## 许可证

MIT
