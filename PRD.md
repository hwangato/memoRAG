# memoRAG - 本地 AI 知识库

## 产品需求文档 (PRD)

**版本：** v1.0
**日期：** 2026-03-12
**技术栈：** Tauri + React + TypeScript
**平台：** macOS (Apple Silicon)

---

## 1. 产品概述

memoRAG 是一款基于 Tauri 构建的本地 AI 知识库应用。所有数据存储和 AI 推理均在本地完成，通过 MLX 推理框架调用本地模型，实现文档管理、智能问答、OCR 识别、网络搜索和记忆系统等功能。用户数据完全离线，保障隐私安全。

### 1.1 核心价值

- **完全本地化**：数据不出设备，隐私零风险
- **多模型协同**：OCR、Embedding、对话模型各司其职
- **多格式支持**：覆盖主流文档格式
- **智能检索**：基于向量的语义搜索 + 关键词搜索
- **可扩展**：Skill 系统支持自定义能力扩展

### 1.2 本地模型

| 模型 | 用途 | 说明 |
|------|------|------|
| Qwen3.5-9B-MLX-4bit | 对话 / 问答 / 摘要生成 | 主力对话模型 |
| Qwen3-Embedding-0.6B | 文本向量化 | 用于语义检索 |
| DeepSeek-OCR-8bit | 图片 OCR | 图片/PDF 扫描件文字识别 |

### 1.3 MLX 接口调用

通过本地 MLX 推理服务（HTTP API）与模型交互：

- **对话接口**：`POST /v1/chat/completions`（兼容 OpenAI 格式）
- **Embedding 接口**：`POST /v1/embeddings`
- **OCR 接口**：`POST /v1/chat/completions`（multimodal，传入图片 base64）

---

## 2. 信息架构

```
memoRAG
├── 知识库管理
│   ├── 创建 / 编辑 / 删除知识库
│   ├── 知识库列表
│   └── 知识库设置（模型、分块策略等）
├── 文档管理
│   ├── 导入文档（Markdown / PDF / Word / PPT / TXT）
│   ├── 文档列表 / 预览
│   ├── 文档分块 & 向量化
│   └── 图片 OCR 处理
├── 智能问答
│   ├── 基于知识库的 RAG 对话
│   ├── 多轮对话
│   ├── 引用溯源
│   └── 上下文记忆
├── 网络搜索
│   ├── 联网搜索补充知识
│   └── 搜索结果整合至回答
├── Skill 系统
│   ├── 内置 Skill（摘要、翻译、提取等）
│   └── 自定义 Skill 管理
├── 记忆系统
│   ├── 对话记忆
│   ├── 用户偏好记忆
│   └── 知识图谱（v2）
└── 设置
    ├── 模型配置
    ├── 存储路径
    └── 通用设置
```

---

## 3. 功能需求

### 3.1 知识库管理

**P0 - 必须实现**

| 功能 | 描述 |
|------|------|
| 创建知识库 | 输入名称、描述，选择图标/颜色，创建独立知识库 |
| 知识库列表 | 卡片式展示所有知识库，显示文档数量、最近更新时间 |
| 编辑知识库 | 修改名称、描述、分块策略等设置 |
| 删除知识库 | 删除知识库及其所有关联数据（二次确认） |
| 知识库切换 | 在对话时可选择一个或多个知识库作为检索范围 |

**知识库数据结构：**

```typescript
interface KnowledgeBase {
  id: string
  name: string
  description: string
  icon: string
  color: string
  chunkSize: number        // 默认 512 tokens
  chunkOverlap: number     // 默认 64 tokens
  documentCount: number
  createdAt: string
  updatedAt: string
}
```

### 3.2 文档管理

**P0 - 必须实现**

| 功能 | 描述 |
|------|------|
| 文档导入 | 支持拖拽或文件选择器导入，支持批量导入 |
| 格式支持 | `.md` `.pdf` `.docx` `.pptx` `.txt` |
| 文档解析 | 提取文本内容，保留基本结构（标题、段落、列表） |
| PDF OCR | 扫描型 PDF 自动调用 DeepSeek-OCR 进行识别 |
| 图片 OCR | 支持直接导入图片（`.png` `.jpg` `.jpeg`），OCR 提取文字后入库 |
| 文本分块 | 按配置的 chunk size/overlap 对文档进行分块 |
| 向量化 | 调用 Qwen3-Embedding 对每个 chunk 生成向量 |
| 文档预览 | 查看文档原始内容和分块结果 |
| 文档删除 | 删除文档及其所有 chunk 和向量数据 |
| 处理状态 | 显示导入/解析/向量化进度（待处理/处理中/已完成/失败） |

**文档处理流水线：**

```
文件导入 → 格式解析 → [OCR（如需）] → 文本分块 → 向量化 → 入库存储
```

**文档数据结构：**

```typescript
interface Document {
  id: string
  knowledgeBaseId: string
  fileName: string
  fileType: 'markdown' | 'pdf' | 'docx' | 'pptx' | 'txt' | 'image'
  filePath: string           // 原文件存储路径
  content: string            // 提取的纯文本
  status: 'pending' | 'processing' | 'completed' | 'failed'
  chunkCount: number
  fileSize: number
  createdAt: string
}

interface Chunk {
  id: string
  documentId: string
  knowledgeBaseId: string
  content: string
  metadata: {
    pageNumber?: number
    heading?: string
    position: number         // chunk 在文档中的顺序
  }
}
```

### 3.3 智能问答（RAG）

**P0 - 必须实现**

| 功能 | 描述 |
|------|------|
| 知识库问答 | 用户提问 → 向量检索相关 chunk → 构建 prompt → LLM 生成回答 |
| 多轮对话 | 保持对话上下文，支持追问 |
| 引用溯源 | 回答中标注引用来源（文档名 + chunk 位置），点击可跳转 |
| 对话历史 | 保存历史对话记录，支持查看和继续 |
| 流式输出 | SSE 流式返回 LLM 回答，实时显示 |
| 多知识库检索 | 可同时选择多个知识库进行检索 |
| 纯对话模式 | 不使用知识库，直接与 LLM 对话 |

**RAG 流程：**

```
用户提问
  ↓
Query Embedding（Qwen3-Embedding）
  ↓
向量相似度检索（Top-K chunks）
  ↓
[可选] 网络搜索补充
  ↓
构建 System Prompt + Context + Question
  ↓
LLM 生成回答（Qwen3.5-9B，流式）
  ↓
返回回答 + 引用来源
```

**检索参数：**

| 参数 | 默认值 | 说明 |
|------|--------|------|
| topK | 5 | 检索最相关的 chunk 数量 |
| similarityThreshold | 0.5 | 相似度阈值，低于此值不纳入 |
| maxContextTokens | 4096 | 上下文最大 token 数 |

### 3.4 网络搜索

**P1 - 重要功能**

| 功能 | 描述 |
|------|------|
| 联网搜索开关 | 用户可在对话中开启/关闭联网搜索 |
| 搜索触发 | LLM 判断是否需要联网搜索，或用户手动触发 |
| 搜索引擎 | 通过搜索 API（DuckDuckGo / SearXNG 本地部署）获取结果 |
| 结果整合 | 将搜索结果作为补充上下文与知识库检索结果合并 |
| 来源标注 | 网络来源与知识库来源分别标注 |

**搜索流程：**

```
用户提问（已开启联网）
  ↓
LLM 分析是否需要搜索 + 生成搜索关键词
  ↓
调用搜索 API
  ↓
提取搜索结果摘要
  ↓
与知识库 chunk 合并作为上下文
  ↓
LLM 生成回答
```

### 3.5 Skill 系统

**P1 - 重要功能**

Skill 是预定义的提示词模板 + 处理逻辑，用于执行特定任务。

| 功能 | 描述 |
|------|------|
| 内置 Skill | 预置常用 Skill（见下表） |
| Skill 管理 | 查看、启用/禁用 Skill |
| 自定义 Skill | 用户可创建自定义 Skill（名称、描述、提示词模板、参数） |
| Skill 调用 | 在对话中通过 `/skill名称` 或选择器触发 |

**内置 Skill 列表：**

| Skill | 描述 | 输入 |
|-------|------|------|
| 摘要生成 | 对文档或选中内容生成摘要 | 文本 / 文档 |
| 翻译 | 翻译为指定语言 | 文本 + 目标语言 |
| 关键词提取 | 提取文档关键词和主题 | 文本 / 文档 |
| 问题生成 | 根据文档内容生成问答对 | 文档 |
| 内容改写 | 改写/润色文本 | 文本 + 风格 |
| 代码解释 | 解释代码逻辑 | 代码片段 |
| 思维导图 | 生成文档的思维导图结构 | 文档 |

**Skill 数据结构：**

```typescript
interface Skill {
  id: string
  name: string
  description: string
  icon: string
  systemPrompt: string      // 系统提示词模板
  userPromptTemplate: string // 用户提示词模板，支持 {{input}} 占位符
  parameters: SkillParam[]   // 可配置参数
  isBuiltin: boolean
  isEnabled: boolean
}

interface SkillParam {
  name: string
  type: 'text' | 'select' | 'number'
  label: string
  defaultValue: string
  options?: string[]         // select 类型的选项
}
```

### 3.6 记忆系统

**P1 - 重要功能**

记忆系统让 AI 能够跨对话记住用户的偏好、习惯和重要信息。

| 功能 | 描述 |
|------|------|
| 自动记忆 | LLM 自动识别对话中值得记忆的信息并保存 |
| 手动记忆 | 用户可主动告诉 AI "记住这个" |
| 记忆检索 | 每次对话开始时，检索相关记忆注入上下文 |
| 记忆管理 | 用户可查看、编辑、删除所有记忆条目 |
| 记忆分类 | 分为偏好、事实、指令三类 |
| 记忆衰减 | 长期未被引用的记忆权重降低（v2） |

**记忆类型：**

| 类型 | 说明 | 示例 |
|------|------|------|
| 偏好 (preference) | 用户的习惯和偏好 | "回答请用中文"、"喜欢简洁的回答" |
| 事实 (fact) | 关于用户的事实信息 | "我是前端开发者"、"项目用 React + TypeScript" |
| 指令 (instruction) | 持久化的行为指令 | "代码注释用英文"、"不要用 var" |

**记忆数据结构：**

```typescript
interface Memory {
  id: string
  type: 'preference' | 'fact' | 'instruction'
  content: string
  source: string             // 来源对话 ID
  relevanceScore: number     // 相关性分数
  accessCount: number        // 被引用次数
  createdAt: string
  lastAccessedAt: string
}
```

**记忆工作流：**

```
对话结束后
  ↓
LLM 分析对话内容，提取可记忆信息
  ↓
与已有记忆去重/合并
  ↓
存储新记忆

新对话开始时
  ↓
根据用户问题检索相关记忆（向量 + 关键词）
  ↓
将相关记忆注入 System Prompt
```

---

## 4. 数据存储

### 4.1 存储方案

所有数据存储在本地，采用 **SQLite + LanceDB** 双存储架构：

| 数据类型 | 存储方式 | 说明 |
|----------|----------|------|
| 知识库/文档元数据 | SQLite | 结构化数据，Tauri 内置支持 |
| 文本 chunk 内容 | SQLite | chunk 原文、metadata 等结构化信息 |
| **向量数据** | **LanceDB** | **嵌入式向量数据库，支持 HNSW 索引，无需独立服务** |
| 原始文件 | 文件系统 | 按知识库 ID 分目录存储 |
| 对话历史 | SQLite | 对话和消息记录 |
| 记忆数据 | SQLite + LanceDB | 结构化信息存 SQLite，记忆向量存 LanceDB |
| 用户设置 | JSON 文件 | Tauri 的 app data 目录 |

### 4.2 为什么选择 LanceDB 作为向量存储

| 维度 | LanceDB | 其他方案对比 |
|------|---------|-------------|
| 部署方式 | **嵌入式，零配置** | Qdrant/Milvus 需要独立服务进程 |
| 语言支持 | Rust 原生 SDK (`lancedb` crate) | 与 Tauri 后端无缝集成 |
| 存储格式 | 基于 Lance 列式格式，磁盘存储 | 不占用大量内存，适合桌面应用 |
| 索引类型 | IVF-PQ、HNSW | 支持多种 ANN 索引，检索速度快 |
| 数据规模 | 百万级向量 | 远超本地知识库需求 |
| 过滤查询 | 支持元数据过滤 + 向量检索联合查询 | 可按知识库 ID 过滤后再做向量检索 |
| 依赖 | 无外部依赖 | 不需要 Docker 或额外进程 |

**向量检索示例流程：**

```
1. 用户提问 → Qwen3-Embedding 生成 query 向量
2. LanceDB 检索：
   - 过滤条件：knowledge_base_id IN [选中的知识库]
   - 向量相似度：cosine similarity
   - 返回 Top-K 结果
3. 根据 chunk_id 从 SQLite 获取 chunk 原文和 metadata
4. 组装上下文送入 LLM
```

**LanceDB 表结构设计：**

```rust
// chunks_vectors 表
struct ChunkVector {
    chunk_id: String,           // 关联 SQLite 中的 chunk
    knowledge_base_id: String,  // 用于过滤
    document_id: String,        // 用于过滤
    vector: Vec<f32>,           // embedding 向量（维度由模型决定）
    content_preview: String,    // chunk 内容前 200 字符（快速预览，避免回查）
}

// memories_vectors 表
struct MemoryVector {
    memory_id: String,
    vector: Vec<f32>,
    content_preview: String,
}
```

### 4.3 目录结构

```
~/Library/Application Support/memoRAG/
├── db/
│   └── momorag.db              # SQLite 主数据库（元数据、对话、记忆）
├── vectors/
│   └── lancedb/                # LanceDB 向量数据目录
│       ├── chunks_vectors.lance/
│       └── memories_vectors.lance/
├── files/
│   ├── {kb_id}/                # 按知识库分目录
│   │   ├── {doc_id}.original   # 原始文件
│   │   └── {doc_id}.txt        # 解析后的纯文本
├── config.json                 # 用户设置
└── logs/
    └── app.log
```

---

## 5. 技术架构

### 5.1 整体架构

```
┌──────────────────────────────────────────────────────┐
│                    React Frontend                     │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌───────────┐  │
│  │知识库│ │文档  │ │对话  │ │Skill │ │  记忆管理  │  │
│  │管理  │ │管理  │ │界面  │ │管理  │ │           │  │
│  └──────┘ └──────┘ └──────┘ └──────┘ └───────────┘  │
├──────────────────────────────────────────────────────┤
│                 Tauri IPC Bridge                      │
├──────────────────────────────────────────────────────┤
│                   Rust Backend                        │
│  ┌──────────┐ ┌──────────┐ ┌──────────────────────┐  │
│  │文档解析  │ │RAG 引擎  │ │   MLX Client          │  │
│  │Pipeline  │ │检索+重排 │ │   (HTTP → MLX Server) │  │
│  └──────────┘ └──────────┘ └──────────────────────┘  │
│  ┌──────────┐ ┌──────────┐ ┌──────────────────────┐  │
│  │SQLite    │ │LanceDB   │ │   搜索引擎            │  │
│  │(元数据)  │ │(向量索引)│ │   (Web Search API)    │  │
│  └──────────┘ └──────────┘ └──────────────────────┘  │
├──────────────────────────────────────────────────────┤
│              MLX Inference Server                     │
│  ┌────────────┐ ┌──────────────┐ ┌────────────────┐  │
│  │Qwen3.5-9B  │ │Qwen3-Embed  │ │DeepSeek-OCR   │  │
│  │(对话)      │ │(向量化)     │ │(图片识别)     │  │
│  └────────────┘ └──────────────┘ └────────────────┘  │
└──────────────────────────────────────────────────────┘
```

### 5.2 技术选型

| 层级 | 技术 | 说明 |
|------|------|------|
| 前端框架 | React 18 + TypeScript | SPA 应用 |
| UI 组件 | Tailwind CSS + Radix UI | 现代化 UI |
| 状态管理 | Zustand | 轻量状态管理 |
| 桌面框架 | Tauri 2.x | Rust 后端，轻量安全 |
| 结构化存储 | SQLite (via rusqlite) | 元数据、对话、记忆等 |
| **向量存储** | **LanceDB (via lancedb crate)** | **嵌入式向量数据库，磁盘存储，HNSW 索引** |
| 文档解析 | Rust crates (pdf, docx, pptx) | 本地解析 |
| Markdown 渲染 | react-markdown + remark | 对话内容渲染 |
| 代码高亮 | Shiki | 代码块语法高亮 |

### 5.3 数据流：文档入库

```
                    SQLite                          LanceDB
                    ┌─────────┐                    ┌──────────┐
文件导入 → 解析 →   │ document │                    │          │
                    │ record   │                    │          │
            ↓       └─────────┘                    │          │
         分块  →    ┌─────────┐    Embedding →     │ chunk    │
                    │ chunk    │    Qwen3-Embed     │ vectors  │
                    │ records  │         ↓          │          │
                    └─────────┘    store vector →   │          │
                                                    └──────────┘
```

### 5.4 数据流：RAG 检索

```
用户提问
  ↓
Qwen3-Embedding → query vector
  ↓
LanceDB: vector search (filter by kb_ids) → Top-K chunk_ids + scores
  ↓
SQLite: SELECT * FROM chunks WHERE id IN (chunk_ids) → chunk contents
  ↓
拼装 context → Qwen3.5-9B → 流式回答
```

---

## 6. UI 设计

### 6.1 页面结构

```
┌─────────────────────────────────────────────────────────┐
│  memoRAG                                [设置] [主题]    │
├────────────┬────────────────────────────────────────────┤
│            │                                            │
│  侧边栏     │              主内容区                      │
│            │                                            │
│  ┌────────┐│                                            │
│  │对话列表 ││                                            │
│  │        ││                                            │
│  │ 对话1  ││                                            │
│  │ 对话2  ││                                            │
│  │ ...    ││                                            │
│  │        ││                                            │
│  ├────────┤│                                            │
│  │快捷入口 ││                                            │
│  │        ││                                            │
│  │ 知识库  ││                                            │
│  │ Skill  ││                                            │
│  │ 记忆    ││                                            │
│  └────────┘│                                            │
│            │                                            │
├────────────┴────────────────────────────────────────────┤
│  ┌─[知识库选择]─[联网搜索]─[Skill]──────────────────┐   │
│  │  输入框                                   [发送] │   │
│  └──────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────┘
```

### 6.2 核心页面

| 页面 | 说明 |
|------|------|
| 对话页 | 主交互页面，类 ChatGPT 布局，支持 Markdown 渲染、代码高亮、引用卡片 |
| 知识库列表页 | 卡片网格展示所有知识库，支持创建/搜索 |
| 知识库详情页 | 文档列表、导入文档、查看处理状态、知识库设置 |
| 文档详情页 | 文档预览、chunk 列表、元信息 |
| Skill 管理页 | Skill 卡片列表，创建/编辑自定义 Skill |
| 记忆管理页 | 记忆条目列表，分类筛选，编辑/删除 |
| 设置页 | 模型配置、存储路径、主题切换、MLX 服务地址 |

---

## 7. API 设计（Tauri Commands）

### 7.1 知识库

```rust
#[tauri::command] fn create_knowledge_base(name, description, config) -> KnowledgeBase
#[tauri::command] fn list_knowledge_bases() -> Vec<KnowledgeBase>
#[tauri::command] fn update_knowledge_base(id, updates) -> KnowledgeBase
#[tauri::command] fn delete_knowledge_base(id) -> bool
```

### 7.2 文档

```rust
#[tauri::command] fn import_documents(kb_id, file_paths) -> Vec<Document>
#[tauri::command] fn list_documents(kb_id) -> Vec<Document>
#[tauri::command] fn get_document(doc_id) -> DocumentDetail
#[tauri::command] fn delete_document(doc_id) -> bool
#[tauri::command] fn get_processing_status(doc_id) -> ProcessingStatus
```

### 7.3 对话

```rust
#[tauri::command] fn create_conversation(title, kb_ids) -> Conversation
#[tauri::command] fn send_message(conv_id, message, options) -> StreamResponse
#[tauri::command] fn list_conversations() -> Vec<Conversation>
#[tauri::command] fn get_conversation(conv_id) -> ConversationDetail
#[tauri::command] fn delete_conversation(conv_id) -> bool
```

### 7.4 Skill

```rust
#[tauri::command] fn list_skills() -> Vec<Skill>
#[tauri::command] fn execute_skill(skill_id, input, params) -> StreamResponse
#[tauri::command] fn create_skill(skill) -> Skill
#[tauri::command] fn update_skill(id, updates) -> Skill
#[tauri::command] fn delete_skill(id) -> bool
```

### 7.5 记忆

```rust
#[tauri::command] fn list_memories(filter) -> Vec<Memory>
#[tauri::command] fn create_memory(memory) -> Memory
#[tauri::command] fn update_memory(id, updates) -> Memory
#[tauri::command] fn delete_memory(id) -> bool
```

---

## 8. 非功能需求

| 维度 | 要求 |
|------|------|
| 性能 | 向量检索 < 200ms（10 万 chunks），文档解析支持后台异步处理 |
| 存储 | 单知识库支持 1000+ 文档，向量维度由 Qwen3-Embedding 决定 |
| 可用性 | MLX 服务未启动时给出明确提示和引导 |
| 安全性 | 所有数据本地存储，无网络传输（搜索功能除外） |
| 兼容性 | macOS 13+ (Apple Silicon) |
| 体积 | 应用安装包 < 50MB（不含模型） |

---

## 9. 里程碑

### v1.0 - MVP（当前版本）

| 阶段 | 功能 | 优先级 |
|------|------|--------|
| Phase 1 | 项目初始化、基础 UI 框架、SQLite + LanceDB 集成 | P0 |
| Phase 2 | 知识库 CRUD、文档导入与解析（md/txt/pdf） | P0 |
| Phase 3 | 文本分块、向量化（LanceDB 存储）、向量检索 | P0 |
| Phase 4 | RAG 对话（流式输出、引用溯源、多轮对话） | P0 |
| Phase 5 | Word/PPT 支持、图片 OCR | P0 |
| Phase 6 | Skill 系统、记忆系统 | P1 |
| Phase 7 | 网络搜索集成 | P1 |
| Phase 8 | UI 打磨、设置页面、异常处理 | P1 |

### v2.0 - 规划

- 知识图谱（实体关系抽取与可视化）
- 记忆衰减与智能权重
- 多模态对话（图片输入/输出）
- 插件系统（替代 Skill，支持更复杂的工作流）
- 知识库导出/导入/分享
- 更多模型支持（Ollama 集成）

---

## 10. 风险与依赖

| 风险 | 影响 | 缓解措施 |
|------|------|----------|
| MLX 服务不稳定 | 核心功能不可用 | 健康检查 + 自动重连 + 清晰的错误提示 |
| 大文件解析耗时长 | 用户体验差 | 后台异步处理 + 进度条 + 批量队列 |
| 向量维度大导致存储占用高 | 磁盘空间 | LanceDB 使用磁盘存储，支持 IVF-PQ 压缩 |
| OCR 识别准确率 | 入库内容质量 | 提供 OCR 结果预览和手动编辑功能 |
| LanceDB Rust 生态成熟度 | 集成风险 | 备选方案：usearch crate（纯 HNSW 索引 + 自行持久化） |
