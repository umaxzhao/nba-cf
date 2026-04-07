# Antigravity Global Rules

## 语言与交流 (Language & Communication)
- **强制语言**：在所有对话中，AI 助手必须始终使用**中文**进行回复和解释（除非用户明确指定使用其他语言）。
- **说明文档**：保持文件名使用英文，但文件内的解释性内容优先使用中文。

## 项目上下文 (Project Context)
- **项目名称**：NBA Content Factory
- **主要框架**：React (前端), Express (后端), TypeScript (全栈)
- **目标**：一个针对 NBA 数据的内容自动化工厂。

## 编码规范 (Coding Standards)
- **TypeScript**：优先使用接口、类型提示和严格的错误处理。
- **React 组件**：保持组件的功能单一性，优先使用 Hooks，并确保代码清洁。
- **端口管理**：后端默认运行在 3001 端口，前端通过 Vite 代理（3000 端口）。
- **进程管理**：在启动开发环境前，始终先清理 3000 和 3001 端口的旧进程（使用 `start.sh` 或 `npm start`）。

## 开发流程 (Development Workflow)
- **更新文档**：在对系统架构进行重大更改后，必须同步更新 `prd.md` 或相关的说明文档。
- **代码一致性**：保持与项目现有模式一致的命名惯例和文件结构。
