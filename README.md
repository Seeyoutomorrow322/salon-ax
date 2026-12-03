# Salon AX — AI 智能美发店综合管理系统

[中文](#中文) · [한국어](#한국어) · [English](#english)

## 中文

### 1. 项目简介

Salon AX 是面向中国延吉单店场景的美发店经营管理与 AI 发型设计系统，涵盖客户、预约、服务记录、模拟收款、经营数据及发型效果预览。本期为教育版 v0.1；当前功能状态以代码为准，不应作为生产业务系统使用。

### 2. 技术栈

| 类别 | 技术 |
| --- | --- |
| 框架 | Next.js 15（App Router）、React 19 |
| 语言 | TypeScript、JavaScript |
| 样式 | Tailwind CSS 3、PostCSS |
| 数据库 | Supabase（PostgreSQL），使用 `@supabase/ssr` 与 `@supabase/supabase-js` |
| 图像 AI | 阿里云 DashScope 异步图像编辑接口；提交地址和模型由环境变量配置，任务状态查询使用 DashScope API |
| 部署 | Netlify 为目标部署平台；仓库中未发现 Netlify 专用配置，实际部署未验证 |

项目界面提供简体中文、韩语和英语文案。

### 3. 快速开始

Next.js 当前依赖声明的 Node.js 版本范围为 `^18.18.0`、`^19.8.0` 或 `>=20.0.0`。建议使用受支持的 Node.js LTS 版本，并安装 npm。

安装依赖：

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

打开 <http://localhost:3000>。生产构建与启动：

```bash
npm run build
npm run start
```

### 4. 环境变量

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

### 5. 数据库初始化

在 Supabase 项目的 **SQL Editor** 中按以下顺序打开每个文件，将**整段 SQL 粘贴并运行**：

1. `supabase/migrations/001_init.sql`
2. `supabase/migrations/002_customer_photos.sql`
3. `supabase/migrations/003_marketing_drafts.sql`
4. `supabase/migrations/004_operations_modules.sql`
5. `supabase/migrations/005_consultation_preferences.sql`

如果在 Supabase 控制台建表流程中出现 RLS 提示，当前教育演示配置选择 **“Run without RLS”**，与现有迁移一致。直接在 SQL Editor 执行 SQL 时，控制台不一定显示该提示。风险说明见第 10 节。

### 6. 目录结构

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

### 7. 已实现功能（按模块，标注 FR 编号）

模块状态按 [Sidebar.tsx](components/Sidebar.tsx) 中的 12 项定义。仓库中未找到 FR 编号或需求追踪文档，因此“对应需求编号”列标为“未提供”。

| 模块 | 状态 | 对应需求编号 | 已有的部分 |
| --- | --- | --- | --- |
| 客户管理 | `implemented` | 未提供 | 创建、查看、搜索、编辑和删除客户；记录中文、韩文、英文姓名、联系方式、生日与备注，并可查看客户详情。 |
| 预约管理 | `implemented` | 未提供 | 创建预约、按日期查看预约；创建时要求选择有效员工，并检查同一员工的预约时间冲突。 |
| 服务记录 | `implemented` | 未提供 | 为客户新增服务摘要和备注，并查看服务记录列表。 |
| 收款 | `implemented` | 未提供 | 记录收款金额、币种、客户和可选的服务记录关联；查看收款记录及按币种汇总的金额。属于模拟记录，不是实际支付。 |
| 经营看板 | `implemented` | 未提供 | 展示四项指标：客户总数（`customers`）、今日未取消预约数（`appointments`）、已完成/已保存咨询数（`consultations` 中状态为 `done`、`completed` 或 `saved`）、按币种汇总的历史收款金额（调用 `get_business_report`）。 |
| AI 咨询 | `partial` | 未提供 | 上传顾客照片、填写发型偏好、自动识别或手动框选头发区域、提交异步图像编辑任务，并可保存咨询结果。推荐理由和注意事项是本地示例文案，不是文本模型生成。 |
| 营销 | `partial` | 未提供 | 按朋友圈、小红书或客户跟进场景生成文案；可编辑生成结果、复制并保存草稿，查看已保存草稿。 |
| 会员 | `partial` | 未提供 | 可创建和查看会员账户，并修改会员等级及积分。账户删除当前未实现。 |
| 员工 | `partial` | 未提供 | 可创建、查看和编辑员工记录，并切换在职状态；员工记录删除当前未实现。 |
| 库存 | `partial` | 未提供 | 可创建、查看、编辑和删除库存品项；品项包含数量、单位、库存阈值及单位成本。 |
| 设置 | `partial` | 未提供 | 可查看和修改门店名称、币种及默认低库存阈值。 |
| 经营报表 | `partial` | 未提供 | 可按日期范围查看收款金额（按币种）、收款笔数、新客户数、预约数和服务记录数。 |

当前 12 项中，5 项为 `implemented`，7 项为 `partial`；没有标记为 `unimplemented` 的菜单项。

### 8. 未实现 / 部分实现清单与后续计划

- **会员**：已有账户创建、列表查询和等级/积分更新；账户删除尚未实现，因此当前并非完整 CRUD。积分规则、优惠券、余额及有效期均未实现。
- **员工**：已有员工记录创建、列表查询、编辑和在职状态切换；删除尚未实现，因此当前并非完整 CRUD。排班、角色权限和业绩提成未实现。
- **库存**：已有品项 CRUD 和阈值配置；出入库流水、安全库存预警及采购未实现。
- **设置**：已有门店名称、币种和默认库存阈值配置；多角色权限、审计日志和备份未实现。
- **经营报表**：已有基础汇总统计；复购率、客单价和转化率未实现。
- **AI 咨询**：发型推荐理由和注意事项目前是多语言示例文案，未接入文本推荐模型；六视角预览未实现，代码中没有 3D 头部建模或多视角预览流程。
- **营销**：支持生成、编辑、复制和保存草稿；不提供自动发送功能。按设计要求，营销内容由用户检查后自行处理，系统不会自动发送。

### 9. 技术局限与风险

1. **数据库未启用 Row Level Security（RLS）**：迁移未启用 RLS，也没有为业务表配置 RLS 策略；应用使用 Supabase anon key 访问数据库。在 Supabase 未额外收紧 Postgres grants 的配置下，匿名密钥可读取和写入业务数据。此配置仅适用于教学演示，不可用于生产环境。
2. **照片存储桶为公开桶**：`customer-photos` 设置为 `public`，存储对象可通过公开链接访问；迁移还允许 `anon` 角色上传。请勿上传真实、敏感或未经授权的顾客照片。
3. **头发区域识别较简单**：浏览器端将亮度低于阈值的像素作为候选区域，再提取最大连通区域；对浅色头发、深色背景等情况识别率较低。识别失败时提供手动框选。
4. **AI 图片仅供预览**：生成图是效果预估，模型可能轻微调整人物特征；实际发型效果仍需设计师判断。
5. **上传文件未自动清理**：原图及自动/手动生成的蒙版会上传到 `customer-photos`；代码未实现这些文件的自动清理。保存失败时对生成结果的清理是尽力而为，不代表原图和蒙版会一并清除。
6. **收款为模拟记录**：收款功能只写入数据库记录，没有接入真实支付渠道或支付状态核验。

### 10. 部署

Netlify 是项目目标部署平台。部署前需在 Netlify 配置第 4 节所列环境变量，并在对应 Supabase 项目按顺序运行数据库迁移。仓库当前未发现 Netlify 专用配置文件，Netlify 上的构建和运行尚未验证；当前教育版配置不能直接用于生产环境。

### 11. 主要路由与接口

**页面路由**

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

**API 路由**

| 方法 | 路径 | 用途 |
| --- | --- | --- |
| `POST` | `/api/hairstyle` | 提交发型图像编辑任务，可附带蒙版 |
| `GET` | `/api/hairstyle/[taskId]` | 查询异步图像任务状态 |
| `POST` | `/api/consultations` | 保存咨询记录、生成图片及其资源记录 |
| `POST` | `/api/marketing/draft` | 生成营销文案草稿 |
| `GET`, `POST` | `/api/marketing/drafts` | 获取最近草稿、保存草稿 |
| `GET`, `POST`, `PATCH`, `DELETE` | `/api/operations/[resource]` | 会员、员工、库存、设置和报表操作；实际支持的方法依资源而异 |

`/api/operations/[resource]` 支持 `membership`、`staff`、`inventory`、`settings` 和 `reports`。其中删除操作目前只支持库存品项；报表通过 `from`、`to` 查询参数指定日期范围。客户、预约、服务和收款的写入主要通过 Next.js Server Actions 完成。

### 12. 数据模型

数据库迁移创建了以下核心业务表：

- `customers`：中文、韩文和英文姓名，以及联系方式、生日和备注。
- `appointments`：客户、员工、预约起止时间、状态和备注；状态包括 `pending`、`confirmed`、`done`、`cancelled`。
- `visits`：客户、可选关联预约、服务摘要和备注。
- `transactions`：客户、可选关联预约/服务记录、金额、币种和收款时间。
- `consultations`、`generated_assets`：咨询记录、偏好、推荐信息及生成图片资源元数据。
- `marketing_drafts`：客户、营销渠道、促销内容和文案。
- `membership_accounts`、`staff`、`inventory_items`、`salon_settings`：会员账户、员工、库存品项和单条门店配置。

`get_business_report(p_start, p_end)` 返回指定时间段内的按币种收款额、收款笔数、新客户数、预约数和服务记录数。

### 13. npm 脚本与验证

以下脚本定义在 `package.json` 中：

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 启动 Next.js 开发服务器 |
| `npm run build` | 创建生产构建并执行类型检查 |
| `npm run start` | 启动已构建的应用 |
| `npm run lint` | 运行项目定义的 `next lint` 脚本；当前是否适用于所安装的 Next.js 版本未验证 |

```bash
npm install
npm run dev
npm run build
npm run start
npm run lint
```

[↑ 返回顶部](#salon-ax--ai-智能美发店综合管理系统)

## 한국어

### 1. 프로젝트 소개

Salon AX는 중국 연길의 단일 미용실 운영과 AI 헤어스타일 디자인을 위한 시스템입니다. 고객, 예약, 서비스 기록, 모의 결제, 운영 데이터와 헤어스타일 미리보기를 제공합니다. 이번 릴리스는 교육용 v0.1이며 실제 운영 환경에 사용하면 안 됩니다.

### 2. 기술 스택

| 구분 | 기술 |
| --- | --- |
| 프레임워크 | Next.js 15（App Router）、React 19 |
| 언어 | TypeScript、JavaScript |
| 스타일 | Tailwind CSS 3、PostCSS |
| 데이터베이스 | Supabase（PostgreSQL）, `@supabase/ssr` 및 `@supabase/supabase-js` |
| 이미지 AI | Alibaba Cloud DashScope 비동기 이미지 편집 API; 제출 URL과 모델은 환경 변수로 설정하고 작업 상태는 DashScope API에서 조회 |
| 배포 | Netlify를 목표로 함; 저장소에 Netlify 전용 설정이 없어 배포는 검증되지 않음 |

인터페이스 문구는 중국어 간체, 한국어, 영어를 제공합니다.

### 3. 빠른 시작

현재 Next.js 의존성의 Node.js 지원 범위는 `^18.18.0`, `^19.8.0` 또는 `>=20.0.0`입니다. 지원되는 Node.js LTS와 npm 사용을 권장합니다.

의존성 설치:

```bash
npm install
```

환경 변수 템플릿을 복사하고 Supabase 및 AI 서비스 값을 입력합니다.

```bash
cp .env.example .env.local
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

개발 서버 시작:

```bash
npm run dev
```

<http://localhost:3000>을 엽니다. 프로덕션 빌드 및 시작:

```bash
npm run build
npm run start
```

### 4. 환경 변수

저장소의 `.env.example`에는 실제로 **8개 변수**가 있으므로 모두 아래에 나열했습니다. 모든 예시 값은 자리 표시자입니다. 실제 값은 각 서비스 콘솔에서 가져와 로컬 `.env.local` 또는 배포 플랫폼의 비밀 설정에만 저장하세요.

| 변수 | 용도 | 발급 위치 / 자리 표시자 예시 |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | 브라우저 및 서버 연결에 사용하는 Supabase 프로젝트 URL | Supabase 프로젝트 설정의 API URL; `https://xxxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon 공개 키 | Supabase 프로젝트 API Keys; `your-supabase-anon-key` |
| `AI_API_URL` | AI 헤어 이미지 편집 작업 제출 주소 | DashScope 이미지 편집 API 설정; `https://xxxx.example/api/v1/services/aigc/image2image/image-synthesis` |
| `AI_API_KEY` | 이미지 생성 및 비동기 작업 조회에 사용하는 키 | Alibaba Cloud DashScope 콘솔; `your-dashscope-api-key` |
| `AI_MODEL` | 이미지 편집 모델 식별자 | DashScope 모델 설정; `your-image-edit-model` |
| `MARKETING_AI_API_URL` | 마케팅 문안 생성을 위한 OpenAI 호환 Chat Completions 주소（서버에서 HTTPS 필요） | 선택한 호환 서비스 제공자의 API 문서; `https://xxxx.example/v1/chat/completions` |
| `MARKETING_AI_API_KEY` | 마케팅 문안 모델 서비스 키 | 선택한 서비스 제공자 콘솔; `your-marketing-ai-api-key` |
| `MARKETING_AI_MODEL` | 마케팅 문안 모델 식별자 | 선택한 서비스 제공자의 모델 설정; `your-marketing-ai-model` |

`NEXT_PUBLIC_` 접두사가 붙은 값은 Next.js 빌드 시 프런트엔드 산출물에 인라인됩니다. 값을 변경하면 반드시 다시 빌드하고 배포해야 합니다. 서버 전용 비밀값을 `NEXT_PUBLIC_` 변수에 넣지 마세요.

### 5. 데이터베이스 초기화

Supabase 프로젝트의 **SQL Editor**에서 다음 파일을 순서대로 열고 전체 SQL을 붙여 넣어 실행합니다.

1. `supabase/migrations/001_init.sql`
2. `supabase/migrations/002_customer_photos.sql`
3. `supabase/migrations/003_marketing_drafts.sql`
4. `supabase/migrations/004_operations_modules.sql`
5. `supabase/migrations/005_consultation_preferences.sql`

Supabase 콘솔의 테이블 생성 과정에서 RLS 안내가 표시되면 현재 교육용 설정에 따라 **“Run without RLS”**를 선택합니다. 이는 기존 마이그레이션과 일치합니다. SQL Editor에서 직접 실행할 때는 해당 안내가 나타나지 않을 수도 있습니다. 위험은 9장을 참조하세요.

### 6. 디렉터리 구조

디렉터리 구조와 인터페이스 목록은 위 중국어 섹션을 참조하세요.

### 7. 구현된 기능（모듈별 상태 및 FR 번호）

모듈 상태는 [Sidebar.tsx](components/Sidebar.tsx)의 12개 항목을 따릅니다. 저장소에서 FR 번호나 요구사항 추적 문서를 찾지 못했으므로 요구사항 번호는 제공되지 않은 것으로 표시합니다.

| 모듈 | 상태 | 요구사항 번호 | 구현된 기능 |
| --- | --- | --- | --- |
| 고객 관리 | `implemented` | 미제공 | 고객 생성, 조회, 검색, 수정, 삭제; 중국어/한국어/영어 이름, 연락처, 생일, 메모와 고객 상세 보기. |
| 예약 관리 | `implemented` | 미제공 | 예약 생성과 날짜별 조회; 활성 직원 선택 및 동일 직원의 시간 중복 확인. |
| 서비스 기록 | `implemented` | 미제공 | 고객 서비스 요약과 메모를 추가하고 목록 조회. |
| 결제 기록 | `implemented` | 미제공 | 금액, 통화, 고객 및 선택적 서비스 기록을 저장하고 통화별 합계 조회. 실제 결제가 아닌 모의 기록입니다. |
| 운영 대시보드 | `implemented` | 미제공 | 고객 수（`customers`）, 오늘 취소되지 않은 예약 수（`appointments`）, 완료/저장 상담 수（`consultations`의 `done`/`completed`/`saved` 상태）, 통화별 과거 수익（`get_business_report`）의 네 지표. |
| AI 상담 | `partial` | 미제공 | 고객 사진 업로드, 헤어 선호 입력, 자동 인식 또는 수동 영역 선택, 비동기 이미지 편집 요청 및 상담 결과 저장. 추천 이유와 주의사항은 텍스트 모델이 아니라 로컬 예시 문구입니다. |
| 마케팅 | `partial` | 미제공 | Moments, Xiaohongshu 또는 고객 후속 연락 문안 생성; 생성 문안 편집, 복사, 초안 저장 및 저장된 초안 조회. |
| 멤버십 | `partial` | 미제공 | 멤버십 계정 생성/조회와 등급 및 포인트 수정. 계정 삭제는 구현되지 않았습니다. |
| 직원 | `partial` | 미제공 | 직원 기록 생성/조회/수정 및 재직 상태 전환. 직원 기록 삭제는 구현되지 않았습니다. |
| 재고 | `partial` | 미제공 | 재고 품목 CRUD; 수량, 단위, 재고 임계값과 단가 저장. |
| 설정 | `partial` | 미제공 | 매장 이름, 통화 및 기본 재고 임계값 조회/수정. |
| 운영 보고서 | `partial` | 미제공 | 기간별 통화별 매출, 결제 건수, 신규 고객 수, 예약 수 및 서비스 기록 수 조회. |

12개 항목 중 5개는 `implemented`, 7개는 `partial`입니다. `unimplemented`로 표시된 메뉴 항목은 현재 없습니다.

### 8. 미구현 / 부분 구현 항목 및 후속 계획

- **멤버십**: 계정 생성, 목록 조회, 등급/포인트 수정이 있습니다. 삭제는 없어 완전한 CRUD가 아닙니다. 포인트 규칙, 쿠폰, 잔액 및 유효기간은 미구현입니다.
- **직원**: 직원 기록 생성, 목록 조회, 수정과 재직 상태 전환이 있습니다. 삭제는 없어 완전한 CRUD가 아닙니다. 근무 일정, 역할 권한, 실적 커미션은 미구현입니다.
- **재고**: 품목 CRUD와 임계값 설정이 있습니다. 입출고 내역, 안전 재고 경고, 구매는 미구현입니다.
- **설정**: 매장 이름, 통화, 기본 재고 임계값 설정이 있습니다. 다중 역할 권한, 감사 로그, 백업은 미구현입니다.
- **운영 보고서**: 기본 집계가 있습니다. 재방문율, 객단가, 전환율은 미구현입니다.
- **AI 상담**: 추천 이유와 주의사항은 다국어 예시 문구이며 텍스트 추천 모델은 연결되지 않았습니다. 6개 시점 미리보기는 미구현이며 코드에 3D 헤드 모델링 또는 다중 시점 미리보기 흐름이 없습니다.
- **마케팅**: 생성, 편집, 복사, 초안 저장을 지원합니다. 설계 요구에 따라 자동 발송은 제공하지 않으며 사용자가 검토한 뒤 직접 처리해야 합니다.

### 9. 기술적 한계 및 위험

1. **데이터베이스에 Row Level Security（RLS）가 활성화되지 않음**: 마이그레이션에서 RLS 또는 업무 테이블 정책을 설정하지 않았고 앱은 Supabase anon key로 연결합니다. Supabase의 Postgres grants를 별도로 제한하지 않으면 익명 키로 업무 데이터를 읽고 쓸 수 있습니다. 교육용으로만 사용하고 프로덕션에는 사용하지 마세요.
2. **공개 스토리지 버킷**: `customer-photos`는 `public`이며 객체를 공개 URL로 접근할 수 있습니다. 마이그레이션은 `anon` 업로드도 허용하므로 실제 개인정보나 무단 사진을 업로드하지 마세요.
3. **단순한 헤어 영역 인식**: 브라우저에서 밝기 임계값 미만의 픽셀을 후보로 삼고 가장 큰 연결 영역을 추출합니다. 밝은 머리카락이나 어두운 배경에서는 인식률이 낮을 수 있으며, 실패 시 수동 선택을 제공합니다.
4. **AI 이미지는 미리보기**: 모델이 인물 특징을 약간 변경할 수 있습니다. 실제 스타일 적용 여부는 디자이너가 판단해야 합니다.
5. **업로드 파일 자동 정리 미구현**: 원본 사진과 자동/수동 마스크가 `customer-photos`에 저장되며 자동 정리되지 않습니다. 저장 실패 시 생성 결과를 정리하는 동작은 best-effort이며 원본과 마스크까지 삭제한다는 뜻은 아닙니다.
6. **결제는 모의 기록**: 실제 결제 서비스나 결제 상태 확인은 연결되어 있지 않습니다.

### 10. 배포

Netlify가 목표 배포 플랫폼입니다. 배포 전에 4장의 환경 변수를 Netlify에 설정하고 Supabase에서 마이그레이션을 순서대로 실행하세요. 저장소에 Netlify 전용 설정이 없으며 실제 Netlify 빌드/실행은 검증되지 않았습니다. 현재 교육용 설정은 프로덕션에 직접 사용할 수 없습니다.

### 11. 주요 경로 및 API

디렉터리 구조와 인터페이스 목록은 위 중국어 섹션을 참조하세요.

### 12. 데이터 모델

마이그레이션은 다음 핵심 테이블을 생성합니다.

- `customers`: 중국어, 한국어, 영어 이름, 연락처, 생일, 메모.
- `appointments`: 고객, 직원, 시작/종료 시간, 상태 및 메모; 상태는 `pending`, `confirmed`, `done`, `cancelled`.
- `visits`: 고객, 선택적 예약 연결, 서비스 요약 및 메모.
- `transactions`: 고객, 선택적 예약/서비스 연결, 금액, 통화 및 결제 시간.
- `consultations`, `generated_assets`: 상담, 선호도, 추천 정보와 생성 이미지 리소스 메타데이터.
- `marketing_drafts`: 고객, 마케팅 채널, 프로모션 및 문안.
- `membership_accounts`, `staff`, `inventory_items`, `salon_settings`: 멤버십 계정, 직원, 재고 품목, 단일 매장 설정.

`get_business_report(p_start, p_end)`는 기간별 통화별 매출, 결제 건수, 신규 고객 수, 예약 수 및 서비스 기록 수를 반환합니다.

### 13. npm 스크립트 및 검증

다음 스크립트는 `package.json`에 정의되어 있습니다.

| 명령 | 용도 |
| --- | --- |
| `npm run dev` | Next.js 개발 서버 실행 |
| `npm run build` | 프로덕션 빌드 및 타입 검사 |
| `npm run start` | 빌드된 앱 실행 |
| `npm run lint` | 프로젝트의 `next lint` 스크립트 실행; 설치된 Next.js 버전에서의 호환성은 검증되지 않음 |

```bash
npm install
npm run dev
npm run build
npm run start
npm run lint
```

[↑ 返回顶部](#salon-ax--ai-智能美发店综合管理系统)

## English

### 1. Project Overview

Salon AX is a salon operations and AI hairstyle-design system for a single salon in Yanji, China. It covers customers, appointments, service records, simulated payments, business data, and hairstyle previews. This is educational edition v0.1; the current implementation is not intended for production use.

### 2. Technology Stack

| Area | Technology |
| --- | --- |
| Framework | Next.js 15（App Router）、React 19 |
| Languages | TypeScript、JavaScript |
| Styling | Tailwind CSS 3、PostCSS |
| Database | Supabase（PostgreSQL）, using `@supabase/ssr` and `@supabase/supabase-js` |
| Image AI | Alibaba Cloud DashScope asynchronous image-editing API; submission URL and model are configured through environment variables, and task status is queried through DashScope |
| Deployment | Netlify is the target platform; no Netlify-specific configuration was found in the repository, and deployment is unverified |

The interface includes Simplified Chinese, Korean, and English translations.

### 3. Quick Start

The current Next.js dependency supports Node.js `^18.18.0`, `^19.8.0`, or `>=20.0.0`. An actively supported Node.js LTS release and npm are recommended.

Install dependencies:

```bash
npm install
```

Copy the environment template and fill in the Supabase and AI service settings:

```bash
cp .env.example .env.local
```

Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

Start the development server:

```bash
npm run dev
```

Open <http://localhost:3000>. Build and start the production app:

```bash
npm run build
npm run start
```

### 4. Environment Variables

The repository's `.env.example` actually defines **8 variables**, all listed below. Every example is a placeholder. Get real values from the relevant service consoles and store them only in local `.env.local` or your deployment platform's secret settings.

| Variable | Purpose | Where to obtain it / placeholder |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL for browser and server clients | Supabase project API settings; `https://xxxx.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public Supabase anon key | Supabase project API Keys; `your-supabase-anon-key` |
| `AI_API_URL` | Endpoint for submitting AI hairstyle image-edit tasks | DashScope image-editing API settings; `https://xxxx.example/api/v1/services/aigc/image2image/image-synthesis` |
| `AI_API_KEY` | Image-generation key, also used to query asynchronous tasks | Alibaba Cloud DashScope console; `your-dashscope-api-key` |
| `AI_MODEL` | Image-editing model identifier | DashScope model settings; `your-image-edit-model` |
| `MARKETING_AI_API_URL` | OpenAI-compatible Chat Completions endpoint for marketing copy（HTTPS required by the server） | API documentation for the chosen compatible provider; `https://xxxx.example/v1/chat/completions` |
| `MARKETING_AI_API_KEY` | Marketing copy model service key | Chosen provider console; `your-marketing-ai-api-key` |
| `MARKETING_AI_MODEL` | Marketing copy model identifier | Chosen provider model settings; `your-marketing-ai-model` |

Values prefixed with `NEXT_PUBLIC_` are inlined into the frontend build by Next.js. Changing them requires a rebuild and redeployment. Never put server-side secrets in `NEXT_PUBLIC_` variables.

### 5. Database Initialization

In the Supabase project's **SQL Editor**, open the files in order, paste each complete SQL file, and run it:

1. `supabase/migrations/001_init.sql`
2. `supabase/migrations/002_customer_photos.sql`
3. `supabase/migrations/003_marketing_drafts.sql`
4. `supabase/migrations/004_operations_modules.sql`
5. `supabase/migrations/005_consultation_preferences.sql`

If the Supabase table-creation flow prompts about RLS, this educational setup selects **“Run without RLS”**, matching the existing migrations. The SQL Editor may not show this prompt when running SQL directly. See section 9 for the risks.

### 6. Directory Structure

See the Chinese section above for the directory structure and API list.

### 7. Implemented Features（Module Status and FR IDs）

Module status follows the 12 entries in [Sidebar.tsx](components/Sidebar.tsx). No FR IDs or requirements-tracking document were found in the repository, so requirement IDs are marked as not provided.

| Module | Status | Requirement ID | Implemented portion |
| --- | --- | --- | --- |
| Customer management | `implemented` | Not provided | Create, view, search, edit, and delete customers; store Chinese, Korean, and English names, contact details, birthday, and notes; view customer details. |
| Appointment management | `implemented` | Not provided | Create appointments and view them by date; require an active stylist and check time conflicts for the same stylist. |
| Service records | `implemented` | Not provided | Add and list customer service summaries and notes. |
| Payments | `implemented` | Not provided | Record amount, currency, customer, and an optional service-record link; view records and totals by currency. These are simulated records, not real payments. |
| Business dashboard | `implemented` | Not provided | Four metrics: total customers（`customers`）, today's non-cancelled appointments（`appointments`）, completed/saved consultations（`consultations` with status `done`, `completed`, or `saved`）, and historical revenue by currency（`get_business_report`）. |
| AI consultation | `partial` | Not provided | Upload a customer photo, enter hairstyle preferences, detect or manually select a hair region, submit asynchronous image-edit tasks, and save consultation results. Recommendation reasons and cautions are local sample copy, not text-model output. |
| Marketing | `partial` | Not provided | Generate copy for Moments, Xiaohongshu, or customer follow-up; edit and copy generated text, save drafts, and view saved drafts. |
| Membership | `partial` | Not provided | Create and view membership accounts and update tiers and points. Account deletion is not implemented. |
| Staff | `partial` | Not provided | Create, view, and edit staff records and toggle active status. Staff-record deletion is not implemented. |
| Inventory | `partial` | Not provided | CRUD for inventory items, including quantity, unit, stock threshold, and unit cost. |
| Settings | `partial` | Not provided | View and update salon name, currency, and default low-stock threshold. |
| Business reports | `partial` | Not provided | View date-range totals for revenue by currency, payment count, new customers, appointments, and visits. |

Of the 12 entries, 5 are `implemented` and 7 are `partial`; no menu item is currently marked `unimplemented`.

### 8. Incomplete Features and Follow-up

- **Membership**: Account creation, listing, and tier/point updates exist. Deletion is missing, so this is not full CRUD. Point rules, coupons, balances, and expiry are not implemented.
- **Staff**: Staff record creation, listing, editing, and active-status toggling exist. Deletion is missing, so this is not full CRUD. Scheduling, role permissions, and performance commissions are not implemented.
- **Inventory**: Item CRUD and threshold configuration exist. Stock-in/out history, safety-stock alerts, and purchasing are not implemented.
- **Settings**: Salon name, currency, and default stock-threshold settings exist. Multiple-role permissions, audit logs, and backups are not implemented.
- **Business reports**: Basic aggregate statistics exist. Repeat-customer rate, average spend, and conversion rate are not implemented.
- **AI consultation**: Recommendation reasons and cautions are multilingual sample copy; no text recommendation model is connected. Six-view preview is not implemented, and the code contains no 3D head modeling or multi-view preview flow.
- **Marketing**: Generation, editing, copying, and draft saving are supported. Automatic sending is intentionally unavailable; users must review and handle the content themselves.

### 9. Technical Limitations and Risks

1. **Row Level Security（RLS）is not enabled**: The migrations do not enable RLS or add policies for business tables, and the app accesses Supabase using an anon key. Unless Postgres grants are restricted separately in Supabase, the anonymous key can read and write business data. This setup is for education only and must not be used in production.
2. **Public photo bucket**: `customer-photos` is configured as `public`, so objects can be accessed by public URL. The migration also allows `anon` uploads. Do not upload real, sensitive, or unauthorized customer photos.
3. **Basic hair-region detection**: In the browser, pixels below a luminance threshold are candidates and the largest connected component is selected. Detection can be poor for light hair or dark backgrounds; manual selection is available when detection fails.
4. **AI images are previews only**: The model may slightly alter a person's features. A stylist must judge the real-world hairstyle result.
5. **Uploaded files are not automatically cleaned up**: Original photos and automatic/manual masks are uploaded to `customer-photos` and have no automatic cleanup. Cleanup of generated results after a save failure is best-effort and does not remove the original photo or masks.
6. **Payments are simulated records**: No real payment provider or payment-status verification is integrated.

### 10. Deployment

Netlify is the target deployment platform. Before deployment, configure the section 4 environment variables in Netlify and run the database migrations in order in Supabase. No Netlify-specific configuration was found in the repository, and a Netlify build/deployment has not been verified. The current educational setup must not be used directly in production.

### 11. Main Routes and APIs

See the Chinese section above for the directory structure and API list.

### 12. Data Model

The migrations create these core tables:

- `customers`: Chinese, Korean, and English names, contact details, birthday, and notes.
- `appointments`: customer, staff member, start/end time, status, and notes; statuses are `pending`, `confirmed`, `done`, and `cancelled`.
- `visits`: customer, optional appointment link, service summary, and notes.
- `transactions`: customer, optional appointment/visit links, amount, currency, and payment time.
- `consultations`, `generated_assets`: consultation, preferences, recommendation data, and generated-image asset metadata.
- `marketing_drafts`: customer, marketing channel, promotion, and copy.
- `membership_accounts`, `staff`, `inventory_items`, `salon_settings`: membership accounts, staff, inventory items, and the single salon-settings row.

`get_business_report(p_start, p_end)` returns revenue by currency, payment count, new-customer count, appointment count, and visit count for the selected period.

### 13. npm Scripts and Validation

The following scripts are defined in `package.json`:

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Create a production build and run type checks |
| `npm run start` | Start the built application |
| `npm run lint` | Run the project's `next lint` script; compatibility with the installed Next.js version is unverified |

```bash
npm install
npm run dev
npm run build
npm run start
npm run lint
```

[↑ 返回顶部](#salon-ax--ai-智能美发店综合管理系统)
