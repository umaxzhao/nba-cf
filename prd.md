# NBA Content Factory — 产品需求文档 (PRD) v5.0

> 最后更新：2026-04-09
> 变更：v4.0 → v5.0，重构开发计划，明确优先级与验收标准

---

## 1. 项目简介 (Overview)

NBA Content Factory 是面向中文 NBA 内容创作者的 **AI 原生内容自动化工厂**。产品整合全网 NBA 资讯、数据与社交趋势，实现从"热点发现"到"多格式内容生成"的全链路自动化。

### 核心理念
**N-to-1 Synthesis**：多维素材 → 一次 AI 对话 → 多格式产出（文章 / 海报 / 视频 / 播客）

### 当前阶段定位
**MVP 已完成，进入体验打磨与自动化扩展阶段。** 核心交互链路（发现→对话→生成）已闭环，下一阶段聚焦：
1. 交互体验完善（DnD、实时 citation、二次编辑）
2. Autopilot 能力扩展（多格式 + 持久化 + 智能度提升）
3. Workflow 引擎落地（可视化编排）

---

## 2. 目标用户 (Target Users)

| 角色 | 描述 | 核心诉求 |
| :--- | :--- | :--- |
| **内容博主** | 小红书/微博/抖音运营 NBA 账号 | 快速跟进热点，降低原创成本 |
| **体育媒体编辑** | 垂类媒体赛事分析与数据报道 | 深度数据挖掘，标准化工作流 |
| **球迷创作者** | 兴趣驱动的个人创作者 | 零门槛产出，社区风格表达 |

---

## 3. 非目标 (Non-Goals)

- **不做**通用体育内容平台（聚焦 NBA）
- **不做**内容分发渠道（只负责生成和导出）
- **不做**视频直播功能
- **不做**UGC 社区 / 用户间内容分享

---

## 4. 核心价值 (Core Values)

| 工厂 | 输入 | 输出 | 状态 |
| :--- | :--- | :--- | :--- |
| **文章工厂** | 多篇源文章 + 数据 | 1 篇原创综述（4 风格）| ✅ 已实现 |
| **海报工厂** | 热点素材 + 平台规格 | 1 张可导出海报（4 平台）| ✅ 已实现 |
| **视频工厂** | 多段生肉/高光素材 | 1 个快节奏集锦视频 | ❌ 规划中 |
| **播客工厂** | 全维度素材 | 1 个双人对谈播客音频 | ❌ 规划中 |

---

## 5. 产品交互设计 (UX Design)

### 5.1 设计语言
- **像素编辑部**：AI Agent 以动画小人在像素工位间走动
- **Bento Glassmorphism**：Bento Grid + 毛玻璃，0px shadow + 10% 透明度边框

### 5.2 用户旅程（四步闭环）

```
发现素材  →  构建上下文  →  AI 对话创作  →  一键生成产出
（左侧）       （勾选）        （中间）          （右侧）
```

| 步骤 | 面板 | 核心交互 |
| :--- | :--- | :--- |
| **1. 发现** | SourceVault | Tab 切换（文章/图片/视频/数据），毛玻璃浮层预览 |
| **2. 选择** | 勾选素材 | 选中项 → Context Tag 出现在 ChatPanel 顶部 |
| **3. 对话** | ChatPanel | 三角色 Agent 切换，Generative UI 卡片，Citation 溯源 |
| **4. 生成** | StudioPanel | "Push to Studio" → Bento Grid 文章/海报/音频卡片 |

---

## 6. 功能模块 (Functional Modules)

### 6.1 SourceVault — 内容素材库 ✅
- 多 Tab 浏览（文章 / 图片 / 视频 / 数据）
- 关键词搜索 + 平台过滤
- 多选勾选，构建 AI 上下文
- SourceDetail 16:9 封面图预览

### 6.2 ChatPanel — 智能对话中心 ✅
- **三角色 Agent**：硬核分析师 / 虎扑老哥 / 创意生产者
- **像素 Avatar 状态机**：Idle / Thinking / Working 三态动画
- **Generative UI 卡片**：数据对比条、雷达图、总结卡、文章摘要
- **Citation 溯源**：`[1][2]` 标记 + hover 跨面板高亮
- SSE 流式输出 + 多行输入 + Cmd+Enter + 历史导航

### 6.3 StudioPanel — 创作产出中心 ✅
- Bento Grid 展示产出资产
- 海报生成器：Canvas API，4 平台规格
- 任务队列与历史产出
- 一键导出（dataURL / base64）

### 6.4 AutopilotPanel — 自动化编辑部 ✅
- 自动发现热点选题（24/7 监控）
- 一键 / 批量触发内容生成
- 5s 轮询实时状态
- **当前局限**：仅支持文章输出；队列存内存，重启丢失

### 6.5 WorkflowCanvas — 可视化工作流 ⚠️
- ReactFlow 基础架构已搭建
- **缺失**：节点连线、数据流向、持久化、联动生成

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
| 文章生成耗时 | < 30s（端到端）| ⬜ 待测量 |
| 海报生成耗时 | < 5s（Canvas 渲染）| ⬜ 待测量 |
| 单次对话上下文素材数 | ≥ 5 条同时引用 | ✅ 已支持 |
| Citation 溯源准确率 | ≥ 90% | ⚠️ 流式中未实现 |
| Autopilot 日均自动任务 | ≥ 10 条热点选题 | ⬜ 待上线后统计 |
| 测试覆盖率 | ≥ 70% 关键组件 | ⬜ 当前 7 个用例 |

---

## 9. 已知问题与技术债务

| 问题 | 影响 | 优先级 |
| :--- | :--- | :--- |
| Autopilot 队列仅存内存，重启丢失 | 自动化任务状态丢失 | P0 |
| Citation 仅在完整响应后解析，流式输出中无实时 citation | 用户体验断层 | P0 |
| WorkflowCanvas 无连线逻辑，无法实际使用 | 功能不可用 | P1 |
| ChatPanel → StudioPanel 无拖拽交互 | 交互不够直观 | P1 |
| 产出无法二次编辑 / 重新生成 | 用户无法微调 | P1 |
| Autopilot 仅支持文章，不支持海报/视频/播客 | 自动化覆盖不全 | P1 |
| 发现逻辑简单（按 source 分组），缺乏智能聚类 | 选题质量受限 | P2 |
| 无聊天历史持久化 | 对话内容刷新丢失 | P2 |
| 组件测试覆盖率低（仅 7 用例）| 回归风险高 | P2 |

---

## 10. 开发计划

### Phase 3：体验打磨与自动化完善（当前重点，预计 2-3 周）

> 目标：修复 MVP 体验缺口，让已实现功能"真正好用"

| ID | 类型 | 任务 | 验收标准 | 预估 |
| :--- | :--- | :--- | :--- | :--- |
| T3.1 | ✨ | **Citation 流式实时解析**：SSE 流中实时渲染 `[1][2]` badge，点击可溯源 | 流式输出过程中 citation 实时出现且可点击 | 2d |
| T3.2 | 🎨 | **Drag & Drop**：ChatPanel GenerativeCard → StudioPanel（HTML5 原生 DnD）| 拖拽卡片到 Studio 自动创建产出任务 | 2d |
| T3.3 | ✨ | **Studio 二次编辑**：产出卡片支持调参重新生成（风格/平台/Agent 切换）| 编辑弹窗 → 修改参数 → 重新生成 | 2d |
| T3.4 | 🤖 | **Autopilot 多格式**：扩展支持 poster 输出类型（video/podcast 后续）| 可选择 article / poster 作为输出 | 2d |
| T3.5 | 🗄️ | **Autopilot 队列持久化**：新增 `topics` 表，队列状态写入 PostgreSQL | 重启服务后队列和结果不丢失 | 1d |
| T3.6 | 🧪 | **Citation 数据链路测试**：sourceId / sourceType / text 全量覆盖 | 新增 ≥ 5 个测试用例，全部通过 | 1d |

### Phase 4：工作流引擎（次优先级，预计 2-3 周）

> 目标：让 WorkflowCanvas 从"空壳"变为"可用的可视化编排工具"

| ID | 类型 | 任务 | 验收标准 | 预估 |
| :--- | :--- | :--- | :--- | :--- |
| T4.1 | 🎨 | **WorkflowCanvas 连线逻辑**：节点间拖拽连接、数据流向可视化 | 可创建/删除连线，连线有方向箭头 | 3d |
| T4.2 | 🤖 | **多节点类型**：source → article / poster / podcast 节点 | 至少支持 3 种节点类型 | 2d |
| T4.3 | 🗄️ | **Workflow 持久化**：保存/恢复工作流，支持模板复用 | 新增 `workflows` 表，CRUD API | 2d |
| T4.4 | 🤖 | **节点联动生成**：连线完成后自动触发下游节点 | 上游输出自动作为下游输入 | 2d |

### Phase 5：全链路多媒体合成（长期，预计 4-6 周）

> 目标：补齐视频和播客两大内容格式

| ID | 类型 | 任务 | 验收标准 | 预估 |
| :--- | :--- | :--- | :--- | :--- |
| T5.1 | 🤖 | **video_worker 基础架构**：FFmpeg 集成、素材管理、输出格式 | 可调用 FFmpeg 拼接视频 | 4d |
| T5.2 | 🤖 | **FFmpeg 自动化**：多段素材拼接 + 转场 + 节奏匹配 | 输入多段视频 → 输出带转场的集锦 | 3d |
| T5.3 | 🧠 | **关键动作识别**：基于比赛数据高光时间戳定位精彩片段 | 自动标记精彩时间段 | 4d |
| T5.4 | 🎨 | **动态字幕压制**：字幕 + 比分叠加 + 品牌水印 | 视频包含叠加信息 | 2d |
| T5.5 | 🤖 | **Qwen3-TTS 接入**：文本到语音基础转换 | 可调用 TTS API 生成音频 | 2d |
| T5.6 | 🧠 | **双音色播客合成**：模拟双人对谈，角色交替朗读 | 生成两人交替对话音频 | 3d |
| T5.7 | 🎨 | **音频后期处理**：BGM + 音效 + 淡入淡出 | 播客含背景音乐和过渡效果 | 2d |
| T5.8 | 🤖 | **多平台导出适配**：小红书长图 / 抖音 9:16 / X 数据卡 | 各平台格式正确输出 | 2d |
| T5.9 | 🧠 | **SEO 标题生成**：基于平台特性自动优化标题 | 生成平台适配的标题变体 | 1d |

### Phase 6：愿景功能（规划中）

| ID | 类型 | 任务 | 依赖 |
| :--- | :--- | :--- | :--- |
| T6.1 | 🎨 | 比赛日模式：实时数据流 + 每节小结自动生成 | 实时数据源接入 |
| T6.2 | 🎨 | 内容日历：可视化日历 + 赛程联动 | Phase 4 工作流 |
| T6.3 | 🧠 | Insight Engine：数据异常 / 里程碑自动检测 | Phase 5 数据处理 |
| T6.4 | 🤖 | Voice Copilot：语音指令 + 播客实时微调 | Phase 5 TTS |

---

## 11. 数据库扩展计划

### 当前已有表
- `newsfeed` — 新闻/内容源
- `videos` — 视频内容
- `data_highlights` — 比赛集锦
- `data_games` — 比赛数据
- `data_players` — 球员数据
- `data_teams` — 球队数据
- `data_player_stats` — 球员统计

### Phase 3 需新增
```sql
-- Autopilot 队列持久化
CREATE TABLE topics (
  id          TEXT PRIMARY KEY,
  title       TEXT NOT NULL,
  description TEXT,
  source_ids  TEXT[],          -- 关联的素材 ID
  status      TEXT DEFAULT 'pending',  -- pending | generating | completed | failed
  agent       TEXT DEFAULT 'analyst',  -- analyst | hupu | creative
  output_type TEXT DEFAULT 'article',  -- article | poster | video | podcast
  result      JSONB,                   -- 生成结果
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);
```

### Phase 4 需新增
```sql
-- 工作流持久化
CREATE TABLE workflows (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  nodes       JSONB NOT NULL,            -- ReactFlow 节点数据
  edges       JSONB NOT NULL,            -- ReactFlow 连线数据
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);

-- 聊天历史
CREATE TABLE chat_sessions (
  id          TEXT PRIMARY KEY,
  title       TEXT,
  messages    JSONB NOT NULL,
  source_ids  TEXT[],
  agent       TEXT DEFAULT 'analyst',
  created_at  TIMESTAMPTZ DEFAULT NOW(),
  updated_at  TIMESTAMPTZ DEFAULT NOW()
);
```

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
