# NBA Content Factory — 产品需求文档 (PRD) v7.0

> 最后更新：2026-04-18
> 变更：v6.0 → v7.0，产品从“内容工厂”升级为“NotebookLM 式 NBA 知识工作台”

---

## 1. 项目简介 (Overview)

NBA Content Factory 是面向中文 NBA 内容创作者的 **AI 原生内容自动化工厂**。产品整合全网 NBA 资讯、数据与社交趋势，实现从"热点发现"到"多格式内容生成"的全链路自动化。

### 核心理念
**Notebook-to-Output**：一个主题 Notebook → 持续积累资料与笔记 → 反复问答与追问 → 多格式产出（文章 / 海报 / 视频 / 播客）

### 当前阶段定位
**Phase 3/4/5/6 全部完成，进入 NotebookLM 化阶段。** 核心交互链路（发现→对话→生成）已闭环，全部工厂（文章/海报/视频/播客）已实现，下一阶段聚焦：
1. Notebook 作为主对象，统一资料、笔记、问答、生成
2. 资料摘要 / 推荐问题 / 时间线 / 变化检测
3. 音频概览与主题化知识沉淀

---

## 2. 目标用户 (Target Users)

| 角色 | 描述 | 核心诉求 |
| :--- | :--- | :--- |
| **内容博主** | 小红书/微博/抖音运营 NBA 账号 | 快速跟进热点，降低原创成本 |
| **体育媒体编辑** | 垂类媒体赛事分析与数据报道 | 深度数据挖掘，标准化工作流 |
| **球迷创作者** | 兴趣驱动的个人创作者 | 零门槛产出，社区风格表达 |
| **研究型创作者** | 专注球队 / 球员 / 交易专题的深度用户 | 围绕一个主题持续追问、积累笔记、复用证据 |

---

## 3. 非目标 (Non-Goals)

- **不做**通用体育内容平台（聚焦 NBA）
- **不做**内容分发渠道（只负责生成和导出）
- **不做**视频直播功能
- **不做**UGC 社区 / 用户间内容分享
- **不做**脱离资料上下文的泛聊型 AI 助手

---

## 4. 核心价值 (Core Values)

| 工厂 | 输入 | 输出 | 状态 |
| :--- | :--- | :--- | :--- |
| **文章工厂** | 多篇源文章 + 数据 | 1 篇原创综述（4 风格）| ✅ 已实现 |
| **海报工厂** | 热点素材 + 平台规格 | 1 张可导出海报（4 平台）| ✅ 已实现 |
| **视频工厂** | 多段生肉/高光素材 | 1 个快节奏集锦视频 | ✅ 已实现 |
| **播客工厂** | 全维度素材 | 1 个双人对谈播客音频 | ✅ 已实现 |
| **Notebook 工作台** | 主题资料 + 笔记 + 追问 | 1 个可持续更新的主题知识本 | 🔄 新增 |

---

## 5. 产品交互设计 (UX Design)

### 5.1 设计语言
- **像素编辑部**：AI Agent 以动画小人在像素工位间走动
- **Bento Glassmorphism**：Bento Grid + 毛玻璃，0px shadow + 10% 透明度边框

### 5.2 用户旅程（Notebook 四步闭环）

```
创建 Notebook  →  导入资料并摘要  →  追问与沉淀笔记  →  生成与导出
（主题容器）        （资料组织）         （知识工作）         （内容分发）
```

| 步骤 | 面板 | 核心交互 |
| :--- | :--- | :--- |
| **1. 创建** | Notebook 入口 | 选择主题模板：比赛复盘 / 球员追踪 / 球队分析 / 交易专题 |
| **2. 导入** | SourceVault | Tab 切换（文章/图片/视频/数据），资料进入当前 Notebook |
| **3. 工作** | Notebook Workspace / ChatPanel | AI 摘要、推荐问题、引用回答、用户笔记沉淀 |
| **4. 产出** | StudioPanel | "Push to Studio" → 文章 / 海报 / 视频 / 播客导出 |

---

## 6. 功能模块 (Functional Modules)

### 6.1 Notebook System — 主题知识本 ✅/🔄
- 一个 Notebook 对应一个明确主题：比赛、球员、球队、交易、赛季节点
- Notebook 统一承载来源、笔记、问题、时间线与输出
- 支持模板化创建：赛后复盘 / 赛前前瞻 / 球员追踪 / 专题分析
- 支持 Notebook 级别的导出、复用和版本迭代

### 6.2 SourceVault — 内容素材库 ✅
- 多 Tab 浏览（文章 / 图片 / 视频 / 数据）
- 关键词搜索 + 平台过滤
- 多选勾选，加入当前 Notebook
- SourceDetail 16:9 封面图预览

### 6.3 Notebook Workspace / ChatPanel — 智能工作区 ✅/🔄
- **Notebook Brief**：自动生成主题概览、关键结论、争议点、推荐追问
- **Suggested Questions**：根据资料自动生成高质量追问
- **三角色 Agent**：硬核分析师 / 虎扑老哥 / 创意生产者
- **像素 Avatar 状态机**：Idle / Thinking / Working 三态动画
- **Generative UI 卡片**：数据对比条、雷达图、总结卡、文章摘要
- **Citation 溯源**：`[1][2]` 标记 + hover 跨面板高亮
- SSE 流式输出 + 多行输入 + Cmd+Enter + 历史导航
- 用户笔记沉淀：将关键判断存入 Notebook Notes，供后续生成复用

### 6.4 StudioPanel — 创作产出中心 ✅
- Bento Grid 展示产出资产
- 海报生成器：Canvas API，4 平台规格
- 任务队列与历史产出
- 一键导出（dataURL / base64）

### 6.5 Notebook Intelligence — 资料增强层 🔄
- Source Summaries：每条来源先摘要再进入对话
- Timeline View：按时间线展示比赛、伤病、舆情与交易变化
- Change Detection：自动提示结论变化与数据趋势反转
- Source Gap Finder：提示还缺哪些资料，帮助补齐 Notebook 上下文
- Audio Overview：将 Notebook 一键转成播客式语音概览

### 6.6 AutopilotPanel — 自动化编辑部 ✅
- 自动发现热点选题（24/7 监控）
- 一键 / 批量触发内容生成
- 5s 轮询实时状态
- **当前状态**：支持文章/海报/视频/播客四种输出格式，5个 Agent 自主运转

### 6.7 WorkflowCanvas — 可视化工作流 ✅
- ReactFlow 基础架构已搭建
- **节点连线**：Handle + 拖拽连接 ✅
- **数据流向**：动画箭头 + MiniMap ✅
- **持久化**：保存/恢复工作流 ✅
- **联动生成**：连线自动触发下游节点 ✅

---

## 7. 技术栈 (Tech Stack)

| 层级 | 技术选型 | 说明 |
| :--- | :--- | :--- |
| **前端** | React + Vite + TypeScript | Hooks 复杂状态管理 |
| **样式** | Tailwind CSS | 0px shadow + 10% 透明度边框 |
| **图形渲染** | Canvas API | Poster Generator |
| **工作流** | ReactFlow | 节点编排（待完善连线逻辑）|
| **AI** | 阿里通义千问（DashScope）| `qwen-max` 逻辑推理 |
| **后端** | Node.js + Express + TypeScript | RESTful + SSE |
| **数据库** | Prisma + PostgreSQL (Supabase) | newsfeed / videos / highlights / games / players / teams / player_stats |
| **测试** | Vitest | 组件单元测试 |

---

## 8. 成功指标 (Success Metrics)

| 指标 | 目标 | 当前状态 |
| :--- | :--- | :--- |
| 文章生成耗时 | < 30s（端到端）| ⬜ 待上线后测量 |
| 海报生成耗时 | < 5s（Canvas 渲染）| ✅ 已实现（Canvas 即时渲染）|
| 单次对话上下文素材数 | ≥ 5 条同时引用 | ✅ 已支持 |
| Citation 溯源准确率 | ≥ 90% | ✅ 已实现（流式实时解析 + renderStreamingText）|
| Autopilot 日均自动任务 | ≥ 10 条热点选题 | ⬜ 待上线后统计 |
| 测试覆盖率 | ≥ 70% 关键组件 | ✅ 51 用例，8 测试文件 |
| Notebook Brief 生成耗时 | < 5s（主题资料汇总）| ⬜ 待测量 |
| Notebook 推荐问题命中率 | ≥ 80% 用户会点开 | ⬜ 待测量 |
| 单 Notebook 持续引用来源数 | ≥ 10 条资料复用 | ⬜ 待测量 |

---

## 9. 已知问题与技术债务

| 问题 | 影响 | 优先级 | 状态 |
| :--- | :--- | :--- | :--- |
| ~~Autopilot 队列仅存内存，重启丢失~~ | ~~自动化任务状态丢失~~ | ~~P0~~ | ✅ 已修复 (topics 表) |
| ~~Citation 仅在完整响应后解析，流式输出中无实时 citation~~ | ~~用户体验断层~~ | ~~P0~~ | ✅ 已修复 (renderStreamingText) |
| ~~WorkflowCanvas 无连线逻辑，无法实际使用~~ | ~~功能不可用~~ | ~~P1~~ | ✅ 已修复 (Handle + xfade) |
| ~~ChatPanel → StudioPanel 无拖拽交互~~ | ~~交互不够直观~~ | ~~P1~~ | ✅ 已修复 (HTML5 DnD) |
| ~~产出无法二次编辑 / 重新生成~~ | ~~用户无法微调~~ | ~~P1~~ | ✅ 已修复 (Studio regen) |
| ~~Autopilot 仅支持文章，不支持海报/视频/播客~~ | ~~自动化覆盖不全~~ | ~~P1~~ | ✅ 已修复 (多格式) |
| ~~发现逻辑简单（按 source 分组），缺乏智能聚类~~ | ~~选题质量受限~~ | ~~P2~~ | ✅ 已修复 (AI 智能聚类生成标题) |
| ~~无聊天历史持久化~~ | ~~对话内容刷新丢失~~ | ~~P2~~ | ✅ 已修复 (chat_sessions 表 + SessionSelector) |
| 组件测试覆盖率低（仅 7 用例）| 回归风险高 | P2 | ✅ 已修复 (51 测试用例) |

---

## 10. 开发计划

### Phase 3：体验打磨与自动化完善 ✅ 已完成

> 目标：修复 MVP 体验缺口，让已实现功能"真正好用"

| ID | 类型 | 任务 | 验收标准 | 预估 | 状态 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| T3.1 | ✨ | **Citation 流式实时解析**：SSE 流中实时渲染 `[1][2]` badge，点击可溯源 | 流式输出过程中 citation 实时出现且可点击 | 2d | ✅ |
| T3.2 | 🎨 | **Drag & Drop**：ChatPanel GenerativeCard → StudioPanel（HTML5 原生 DnD）| 拖拽卡片到 Studio 自动创建产出任务 | 2d | ✅ |
| T3.3 | ✨ | **Studio 二次编辑**：产出卡片支持调参重新生成（风格/平台/Agent 切换）| 编辑弹窗 → 修改参数 → 重新生成 | 2d | ✅ |
| T3.4 | 🤖 | **Autopilot 多格式**：扩展支持 poster 输出类型（video/podcast 后续）| 可选择 article / poster 作为输出 | 2d | ✅ |
| T3.5 | 🗄️ | **Autopilot 队列持久化**：新增 `topics` 表，队列状态写入 PostgreSQL | 重启服务后队列和结果不丢失 | 1d | ✅ |
| T3.6 | 🧪 | **Citation 数据链路测试**：sourceId / sourceType / text 全量覆盖 | 新增 ≥ 5 个测试用例，全部通过 | 1d | ✅ |

### Phase 4：工作流引擎 ✅ 已完成

> 目标：让 WorkflowCanvas 从"空壳"变为"可用的可视化编排工具"

| ID | 类型 | 任务 | 验收标准 | 预估 | 状态 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| T4.1 | 🎨 | **WorkflowCanvas 连线逻辑**：节点间拖拽连接、数据流向可视化 | 可创建/删除连线，连线有方向箭头 | 3d | ✅ |
| T4.2 | 🤖 | **多节点类型**：source → article / poster / podcast 节点 | 至少支持 3 种节点类型 | 2d | ✅ |
| T4.3 | 🗄️ | **Workflow 持久化**：保存/恢复工作流，支持模板复用 | 新增 `workflows` 表，CRUD API | 2d | ✅ |
| T4.4 | 🤖 | **节点联动生成**：连线完成后自动触发下游节点 | 上游输出自动作为下游输入 | 2d | ✅ |

### Phase 5：全链路多媒体合成 ✅ 已完成

> 目标：补齐视频和播客两大内容格式

| ID | 类型 | 任务 | 验收标准 | 预估 | 状态 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| T5.1 | 🤖 | **video_worker 基础架构**：FFmpeg 集成、素材管理、输出格式 | 可调用 FFmpeg 拼接视频 | 4d | ✅ |
| T5.2 | 🤖 | **FFmpeg 自动化**：多段素材拼接 + 转场 + 节奏匹配 | 输入多段视频 → 输出带转场的集锦 | 3d | ✅ |
| T5.3 | 🧠 | **关键动作识别**：基于比赛数据高光时间戳定位精彩片段 | 自动标记精彩时间段 | 4d | ✅ |
| T5.4 | 🎨 | **动态字幕压制**：字幕 + 比分叠加 + 品牌水印 | 视频包含叠加信息 | 2d | ✅ |
| T5.5 | 🤖 | **Qwen3-TTS 接入**：文本到语音基础转换 | 可调用 TTS API 生成音频 | 2d | ✅ |
| T5.6 | 🧠 | **双音色播客合成**：模拟双人对谈，角色交替朗读 | 生成两人交替对话音频 | 3d | ✅ |
| T5.7 | 🎨 | **音频后期处理**：BGM + 音效 + 淡入淡出 | 播客含背景音乐和过渡效果 | 2d | ✅ |
| T5.8 | 🤖 | **多平台导出适配**：小红书长图 / 抖音 9:16 / X 数据卡 | 各平台格式正确输出 | 2d | ✅ |
| T5.9 | 🧠 | **SEO 标题生成**：基于平台特性自动优化标题 | 生成平台适配的标题变体 | 1d | ✅ |

### Phase 6：智能增强 ✅ 核心功能已落地

| ID | 类型 | 任务 | 依赖 | 状态 |
| :--- | :--- | :--- | :--- | :--- |
| T6.1 | 🎨 | 比赛日模式：实时数据流 + 每节小结自动生成 | 实时数据源接入 | ✅ 已实现（30s轮询+AI节小结）|
| T6.2 | 🎨 | 内容日历：可视化日历 + 赛程联动 | Phase 4 工作流 | ✅ 已实现 |
| T6.3 | 🧠 | Insight Engine：数据异常 / 里程碑自动检测 | Phase 5 数据处理 | ✅ 已实现 |
| T6.4 | 🤖 | Voice Copilot：语音指令 + 播客实时微调 | Phase 5 TTS | ✅ 已实现（浏览器原生语音API）|

### Phase 7：NotebookLM 化工作台 🔄 规划中

> 目标：让产品从“素材驱动的内容工厂”升级为“围绕单个主题持续生长的知识工作台”

| ID | 类型 | 任务 | 验收标准 | 预估 | 状态 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| T7.1 | 🗄️ | **Notebook 数据模型**：新增 notebooks / notebook_sources / notebook_notes / notebook_questions / notebook_outputs | 可创建、绑定、查询一个主题 Notebook | 2d | ⬜ |
| T7.2 | ✨ | **Notebook Brief**：自动生成主题摘要、关键结论、争议点、推荐追问 | 打开 Notebook 即可看到一页总览 | 2d | ⬜ |
| T7.3 | 🎨 | **Suggested Questions**：根据资料自动生成可追问的问题列表 | 每个 Notebook 至少给出 5 条高质量问题 | 1d | ⬜ |
| T7.4 | 🧠 | **Timeline / Change Detection**：按时间线组织资料并提示变化点 | 能识别趋势变化、伤病、交易、舆情节点 | 3d | ⬜ |
| T7.5 | 🎨 | **Notebook Notes**：支持人工笔记沉淀并参与后续生成 | 用户笔记可被引用和复用 | 2d | ⬜ |
| T7.6 | 🤖 | **Audio Overview**：将 Notebook 生成播客式语音概览 | 一键生成 2-5 分钟主题音频 | 2d | ⬜ |

---

## 11. 数据库扩展计划

### 当前已有表（全部已创建 ✅）
- `newsfeed` — 新闻/内容源
- `videos` — 视频内容
- `data_highlights` — 比赛集锦
- `data_games` — 比赛数据
- `data_players` — 球员数据
- `data_teams` — 球队数据
- `data_player_stats` — 球员统计
- `topics` — Autopilot 队列（Phase 3 ✅）
- `workflows` — 工作流持久化（Phase 4 ✅）
- `chat_sessions` — 聊天历史（Phase 4 ✅）

### 存储目录
- `storage/audio/` — TTS 生成音频（mp3/wav）
- `storage/video/` — FFmpeg 生成视频（mp4/webm）
- `storage/poster/` — 海报图片（png/webp）

---

## 12. 完成概览

### API 路由清单
| 路由 | 功能 | 状态 |
| :--- | :--- | :--- |
| `/api/chat` | AI 对话（SSE 流式输出） | ✅ |
| `/api/sources` | 数据源查询 | ✅ |
| `/api/generate` | 内容生成（文章/播客脚本） | ✅ |
| `/api/autopilot` | 自动选题 + 批量生成 | ✅ |
| `/api/poster` | 海报生成（4 平台 Canvas API） | ✅ |
| `/api/workflows` | 工作流 CRUD（JSONB 存储） | ✅ |
| `/api/seo-titles` | SEO 标题生成（4 平台） | ✅ |
| `/api/agents` | Agent 管理 | ✅ |
| `/api/tts` | 语音合成（4 音色 + 对话模式） | ✅ |
| `/api/video` | 视频生成（FFmpeg + 转场 + 水印 + 字幕 + BGM） | ✅ |
| `/api/highlights` | 高光检测（9 种类型 + 叙事文本） | ✅ |
| `/api/calendar` | 内容日历（赛程 + 内容覆盖率） | ✅ |
| `/api/insights` | 数据洞察（异常/里程碑/趋势检测） | ✅ |
| `/api/gameday` | 比赛日模式（实时比分 + AI 节小结） | ✅ |

### Phase 完成状态
| Phase | 任务数 | 完成 | 状态 |
| :--- | :--- | :--- | :--- |
| Phase 3 | 6 | 6 | ✅ |
| Phase 4 | 4 | 4 | ✅ |
| Phase 5 | 9 | 9 | ✅ |
| Phase 6 | 4 | 4 | ✅ |
| **总计** | **23** | **23** | **100%** |

---

## 附录：图标说明

| 图标 | 含义 |
| :--- | :--- |
| 🤖 | AI / Agent 逻辑 |
| 🎨 | UI / 交互设计 |
| 🗄️ | 数据库 / 持久化 |
| 🧠 | 算法 / 智能推断 |
| ✨ | 功能特性 |
| 🧪 | 测试 |
| ✅ | 已完成 |
| ⚠️ | 部分实现 |
| ❌ | 缺失/未开始 |
| ⬜ | 待开发 |
