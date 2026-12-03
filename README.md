# salon-ax
# Salon AX — AI 智能美发店综合管理系统

## 1. 项目简介

Salon AX 是面向中国延吉单店场景的美发店经营管理与 AI 发型设计系统，涵盖客户、预约、服务记录、模拟收款、经营数据及发型效果预览。本期为教育版 v0.1；当前功能状态以代码为准，不应作为生产业务系统使用。

## 2. 技术栈

| 类别 | 技术 |
| --- | --- |
| 框架 | Next.js 15（App Router）、React 19 |
| 语言 | TypeScript、JavaScript |
| 样式 | Tailwind CSS 3、PostCSS |
| 数据库 | Supabase（PostgreSQL），使用 `@supabase/ssr` 与 `@supabase/supabase-js` |
| 图像 AI | 阿里云 DashScope 异步图像编辑接口；提交地址和模型由环境变量配置，任务状态查询使用 DashScope API |
| 部署 | Netlify 为目标部署平台；仓库中未发现 Netlify 专用配置，实际部署未验证 |

项目界面提供简体中文、韩语和英语文案。

## 3. 快速开始

### 环境要求

Next.js 当前依赖声明的 Node.js 版本范围为 `^18.18.0`、`^19.8.0` 或 `>=20.0.0`。建议使用受支持的 Node.js LTS 版本，并安装 npm。

### 安装与运行

```bash
npm install
```

复制环境变量模板并填写 Supabase 与 AI 服务配置：

```bash
cp .env.example .env.local
```

Windows PowerShell 也可以运行：

```powershell
Copy-Item .env.example .env.local
```

启动开发服务器：

```bash
npm run dev
```

打开 <http://localhost:3000>。

生产构建与启动：

```bash
npm run build
npm run start
```

## 4. 环境变量

仓库的 `.env.example` 实际列出 **8 个变量**，因此下表全部列出。所有示例值均为占位符；请从各自服务控制台获取真实配置，并只放在本地 `.env.local` 或部署平台的密钥设置中。

| 变量 | 用途 | 从哪里获取 / 示例占位符 |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase 项目 URL，供浏览器和服务端客户端连接 | Supabase 项目设置中的 API URL；`https://xxxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon 公共密钥 | Supabase 项目 API Keys 页面；`your-supabase-anon-key` |
| `AI_API_URL` | AI 发型图像编辑任务提交地址 | DashScope 图像编辑 API 配置；`https://xxxx.example/api/v1/services/aigc/image2image/image-synthesis` |
| `AI_API_KEY` | 图像生成服务密钥，也用于查询异步任务 | 阿里云 DashScope 控制台；`your-dashscope-api-key` |
| `AI_MODEL` | 图像编辑模型标识 | DashScope 模型配置；`your-image-edit-model` |
| `MARKETING_AI_API_URL` | 营销文案生成的 OpenAI 兼容 Chat Completions 地址（服务端要求 HTTPS） | 所选兼容服务商的 API 文档；`https://xxxx.example/v1/chat/completions` |
| `MARKETING_AI_API_KEY` | 营销文案模型服务密钥 | 所选服务商控制台；`your-marketing-ai-api-key` |
| `MARKETING_AI_MODEL` | 营销文案模型标识 | 所选服务商的模型配置；`your-marketing-ai-model` |

`NEXT_PUBLIC_` 前缀的值会被 Next.js 内联进前端构建产物；修改这些值后必须重新构建并重新部署。不要在 `NEXT_PUBLIC_` 变量中放置服务端密钥。

## 5. 数据库初始化

在 Supabase 项目的 **SQL Editor** 中按以下顺序打开每个文件，将**整段 SQL 粘贴并运行**：

1. `supabase/migrations/001_init.sql`
2. `supabase/migrations/002_customer_photos.sql`
3. `supabase/migrations/003_marketing_drafts.sql`
4. `supabase/migrations/004_operations_modules.sql`
5. `supabase/migrations/005_consultation_preferences.sql`

迁移内容概览：

- `001_init.sql`：创建 `customers`、`appointments`、`visits`、`transactions`、`consultations`、`generated_assets` 及相关索引。
- `002_customer_photos.sql`：创建公开的 `customer-photos` 存储桶，并允许 `anon` 角色向该桶上传文件。
- `003_marketing_drafts.sql`：创建营销草稿表，限制渠道为朋友圈、小红书和客户跟进。
- `004_operations_modules.sql`：创建会员、员工、库存、门店设置表，以及汇总经营数据的 `get_business_report` 函数。
- `005_consultation_preferences.sql`：为咨询记录增加 JSONB 偏好设置字段。

如果在 Supabase 控制台建表流程中出现 RLS 提示，当前教育演示配置选择 **“Run without RLS”**，与现有迁移一致。直接在 SQL Editor 执行 SQL 时，控制台不一定显示该提示。此选择带来的风险见[第 9 节](#9-技术局限与风险重要)。

## 6. 目录结构

```text
salon-ax/
├── app/                 # Next.js 页面路由、API 路由与服务端 actions
├── components/          # 侧边栏、页面客户端组件和表单
├── i18n/                # 中文、韩语、英语字典与语言上下文
├── lib/                 # Supabase 客户端、预约冲突与看板数据逻辑
├── public/              # 静态资源
├── supabase/
│   └── migrations/      # 数据库结构与函数迁移
├── types/               # 共享 TypeScript 类型
├── package.json         # 依赖和 npm 脚本
├── tailwind.config.ts   # Tailwind 配置
└── tsconfig.json        # TypeScript 配置
```

### 页面路由

| 路径 | 页面 |
| --- | --- |
| `/` | 经营看板 |
| `/customers` | 客户列表与搜索 |
| `/customers/new` | 新建客户 |
| `/customers/[id]` | 客户详情 |
| `/customers/[id]/edit` | 编辑客户 |
| `/appointments` | 预约列表 |
| `/appointments/new` | 新建预约 |
| `/visits` | 服务记录 |
| `/transactions` | 收款记录 |
| `/ai-consult` | AI 发型咨询 |
| `/marketing` | 营销文案与草稿 |
| `/membership` | 会员账户 |
| `/staff` | 员工记录 |
| `/inventory` | 库存品项 |
| `/settings` | 门店基础设置 |
| `/reports` | 经营报表 |

### API 路由

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| `POST` | `/api/hairstyle` | 提交发型图像编辑任务，可附带蒙版 |
| `GET` | `/api/hairstyle/[taskId]` | 查询异步图像任务状态 |
| `POST` | `/api/consultations` | 保存咨询记录、生成图片及其资源记录 |
| `POST` | `/api/marketing/draft` | 生成营销文案草稿 |
| `GET`, `POST` | `/api/marketing/drafts` | 获取最近草稿、保存草稿 |
| `GET`, `POST`, `PATCH`, `DELETE` | `/api/operations/[resource]` | 会员、员工、库存、设置和报表操作；实际支持的方法依资源而异 |

`/api/operations/[resource]` 支持的资源名为 `membership`、`staff`、`inventory`、`settings` 和 `reports`。其中删除操作目前只支持库存品项；报表通过 `from`、`to` 查询参数指定日期范围。

## 7. 已实现功能（按模块，标注 FR 编号）

模块状态按 [Sidebar.tsx](components/Sidebar.tsx) 中的 12 项定义。仓库中未找到 FR 编号或需求追踪文档，因此“对应需求编号”列标为“未提供”，不据此推断功能状态。

| 模块 | 状态 | 对应需求编号 | 已有的部分 |
| --- | --- | --- | --- |
| 客户管理 | `implemented`（已完成） | 未提供 | 创建、查看、搜索、编辑和删除客户；记录中文、韩文、英文姓名、联系方式、生日与备注，并可查看客户详情。 |
| 预约管理 | `implemented`（已完成） | 未提供 | 创建预约、按日期查看预约；创建时要求选择有效员工，并检查同一员工的预约时间冲突。 |
| 服务记录 | `implemented`（已完成） | 未提供 | 为客户新增服务摘要和备注，并查看服务记录列表。 |
| 收款 | `implemented`（已完成） | 未提供 | 记录收款金额、币种、客户和可选的服务记录关联；查看收款记录及按币种汇总的金额。属于模拟记录，不是实际支付。 |
| 经营看板 | `implemented`（已完成） | 未提供 | 展示四项指标：客户总数（`customers`）、今日未取消预约数（`appointments`）、已完成/已保存咨询数（`consultations` 中状态为 `done`、`completed` 或 `saved`）、按币种汇总的历史收款金额（调用 `get_business_report`）。 |
| AI 咨询 | `partial`（部分完成） | 未提供 | 上传顾客照片、填写发型偏好、自动识别或手动框选头发区域、提交异步图像编辑任务，并可保存咨询结果。推荐理由和注意事项是本地示例文案，不是文本模型生成。 |
| 营销 | `partial`（部分完成） | 未提供 | 按朋友圈、小红书或客户跟进场景生成文案；可编辑生成结果、复制并保存草稿，查看已保存草稿。 |
| 会员 | `partial`（部分完成） | 未提供 | 可创建和查看会员账户，并修改会员等级及积分。账户删除当前未实现。 |
| 员工 | `partial`（部分完成） | 未提供 | 可创建、查看和编辑员工记录，并切换在职状态；员工记录删除当前未实现。 |
| 库存 | `partial`（部分完成） | 未提供 | 可创建、查看、编辑和删除库存品项；品项包含数量、单位、库存阈值及单位成本。 |
| 设置 | `partial`（部分完成） | 未提供 | 可查看和修改门店名称、币种及默认低库存阈值。 |
| 经营报表 | `partial`（部分完成） | 未提供 | 可按日期范围查看收款金额（按币种）、收款笔数、新客户数、预约数和服务记录数。 |

Sidebar 中当前没有标记为 `unimplemented` 的菜单项；以上 12 项里，5 项为 `implemented`，7 项为 `partial`。

## 8. 未实现 / 部分实现清单与后续计划

- **会员**：已有账户创建、列表查询和等级/积分更新；账户删除尚未实现，因此当前并非完整 CRUD。积分规则、优惠券、余额及有效期均未实现。
- **员工**：已有员工记录创建、列表查询、编辑和在职状态切换；删除尚未实现，因此当前并非完整 CRUD。排班、角色权限和业绩提成未实现。
- **库存**：已有品项 CRUD 和阈值配置；出入库流水、安全库存预警及采购未实现。
- **设置**：已有门店名称、币种和默认库存阈值配置；多角色权限、审计日志和备份未实现。
- **经营报表**：已有基础汇总统计；复购率、客单价和转化率未实现。
- **AI 咨询**：发型推荐理由和注意事项目前是多语言示例文案，未接入文本推荐模型；六视角预览未实现，代码中没有 3D 头部建模或多视角预览流程。
- **营销**：支持生成、编辑、复制和保存草稿；不提供自动发送功能。按设计要求，营销内容由用户检查后自行处理，系统不会自动发送。

## 9. 技术局限与风险（重要）

1. **数据库未启用 Row Level Security（RLS）**：迁移未启用 RLS，也没有为业务表配置 RLS 策略；应用使用 Supabase anon key 访问数据库。在 Supabase 未额外收紧 Postgres grants 的配置下，匿名密钥可读取和写入业务数据；部署者应核实实际 grants。此配置仅适用于教学演示，不可用于生产环境。
2. **照片存储桶为公开桶**：`customer-photos` 设置为 `public`，存储对象可通过公开链接访问；迁移还允许 `anon` 角色上传。请勿上传真实、敏感或未经授权的顾客照片。
3. **头发区域识别较简单**：浏览器端将亮度低于阈值的像素作为候选区域，再提取最大连通区域；对浅色头发、深色背景等情况识别率较低。识别失败时提供手动框选。
4. **AI 图片仅供预览**：生成图是效果预估，模型可能轻微调整人物特征；实际发型效果仍需设计师判断。
5. **上传文件未自动清理**：原图及自动/手动生成的蒙版会上传到 `customer-photos`；代码未实现这些文件的自动清理。保存失败时对生成结果的清理是尽力而为，不代表原图和蒙版会一并清除。
6. **收款为模拟记录**：收款功能只写入数据库记录，没有接入真实支付渠道或支付状态核验。

## 10. 部署

Netlify 是项目目标部署平台。部署前需在 Netlify 配置第 4 节所列环境变量，并在对应 Supabase 项目按顺序运行数据库迁移。仓库当前未发现 Netlify 专用配置文件，Netlify 上的构建和运行尚未验证；同时应先解决第 9 节中的 RLS、照片访问和认证授权风险，不能将当前教育版配置直接用于生产环境。
