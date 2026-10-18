> # 🚫 内部讨论稿 —— 不得提交
> ### INTERNAL DISCUSSION DRAFT — DO NOT SUBMIT
>
> 本文件包含 **AI 辅助生成的完整章节**。根据 WIX2002 的 **AI Level 2 – Limited Usage** 政策，
> *"Submitting AI-generated content as original work (e.g., full sections of the report written by AI)"*
> 属于**明确禁止**行为。
>
> **本文件仅用于团队内部头脑风暴与方向讨论。**
> 任何进入 Project Report、Final Presentation 或视频的内容，**必须由团队成员用自己的话重新撰写**。
> 报告正文、**Timeline Analysis** 与 **Budget Analysis** 必须完全由团队自行完成。
>
> ⚠️ 特别注意：本文件的 §9 里程碑排期与 §10 成本估算 **不得** 作为时间线与预算分析使用。
>
> 处置计划：v1 提交前移入 `brainstorm/` 或删除。

---

# UM 校园二手交易平台 —— 项目企划书（技术实施方案）

> 版本：v1.0
> 日期：2026-10-17
> 关联文档：`docs/01-产品策划文案.md`
> 适用阶段：MVP（v1）优先，含 v2 演进预留

---

## 0. 阅读指南

本文回答一个问题：**这个网站到底怎么搭？前端和后端分别做什么？**

| 如果你关心 | 看哪一节 |
|---|---|
| 整体长什么样 | §1 总体架构 |
| 用什么技术 | §2 技术栈选型 |
| 前端怎么组织代码 | §3 前端方案 |
| 后端接口怎么设计 | §4 后端方案 |
| 数据库怎么建 | §5 数据层设计 |
| 怎么上线 | §6 部署与运维 |
| 什么时候能做完 | §9 里程碑排期 |
| 要花多少钱 | §10 成本估算 |

**贯穿全文的三条铁律：**

1. **不做资金流。** 平台是撮合 + 信用 + 沟通，交易在线下用现金 / Touch 'n Go / DuitNow 完成。
2. **不做物流。** 取货点从校园地标枚举中选，3 公里内面交。
3. **不做推荐算法。** 早期供给量小，时间倒序 + 分类 + 搜索就够了。

---

## 1. 总体架构

### 1.1 架构图

```
┌─────────────────────────────────────────────────────────────┐
│                         客户端层                              │
│   手机浏览器 / 桌面浏览器 / PWA（可加到主屏幕）                  │
│   界面语言：中文 / English（双语切换）                          │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTPS
┌──────────────────────────▼──────────────────────────────────┐
│                    Next.js 应用（Vercel）                      │
│                                                              │
│  ┌────────────────────────┐  ┌────────────────────────────┐ │
│  │  React Server Components│  │   Route Handlers (/api)    │ │
│  │  · 页面渲染（SSR/ISR）   │  │   · 业务逻辑               │ │
│  │  · 首屏数据直查数据库    │  │   · 鉴权 / 校验 / 限流      │ │
│  │  · SEO / 分享卡片        │  │   · 事务处理               │ │
│  └────────────────────────┘  └─────────────┬──────────────┘ │
│                                             │                │
│              中间层：Service 层（领域逻辑，前后端共用）          │
└──────┬───────────────┬──────────────────┬──────────────────┘
       │               │                  │
       ▼               ▼                  ▼
┌────────────┐  ┌─────────────┐  ┌──────────────┐  ┌──────────┐
│ PostgreSQL │  │ 对象存储 R2  │  │  Upstash     │  │ Resend   │
│   (Neon)   │  │  商品图片    │  │  Redis 限流   │  │ 邮件验证码│
│  Prisma ORM│  │  预签名直传   │  │  与缓存       │  │          │
└────────────┘  └─────────────┘  └──────────────┘  └──────────┘
```

### 1.2 为什么是"一体化 Next.js"而不是前后端分离

| 方案 | MVP 适用性 | 结论 |
|---|---|---|
| Next.js 全栈（RSC + Route Handlers） | 一套代码、一套部署、TypeScript 类型端到端打通 | ✅ **采用** |
| React SPA + NestJS 独立后端 | 两套仓库、两套 CI、两套部署、跨域调试 | ❌ 早期团队吃不消 |
| 纯静态 + BaaS（Supabase 直连） | 业务规则（审核、权限、状态机）难落地 | ❌ 不安全 |

**关键：** 后端逻辑不是"写不出来"，而是"早期维护两套部署是净损耗"。等业务量上来（v3）再按需拆出独立服务，目录结构（§3.2 按 feature 分模块）已为此预留。

---

## 2. 技术栈选型

### 2.1 定稿清单

| 层 | 选型 | 版本 | 理由 |
|---|---|---|---|
| 语言 | TypeScript | 5.x | 前后端同语言，类型共享 |
| 框架 | Next.js（App Router） | 15.x | SSR + API 一体，分享链接有 OG 卡片 |
| UI | React | 19.x | 跟随 Next 15 |
| 样式 | Tailwind CSS | 4.x | 移动端优先，开发快 |
| 组件 | shadcn/ui（Radix） | latest | 源码可控，可定制，无需设计资源 |
| 图标 | lucide-react | latest | 与 shadcn 配套 |
| 表单 | react-hook-form + Zod | latest | 校验规则前后端共用 |
| 数据库 | PostgreSQL | 16 | 关系型，适配用户-商品-消息-订单 |
| ORM | Prisma | 6.x | 类型安全、迁移管理清晰 |
| 认证 | 自建邮箱验证码 + JWT（httpOnly Cookie） | — | 强制 `@siswa.um.edu.my` 域名 |
| 邮件 | Resend | — | 免费 3000 封/月，SDK 简单 |
| 图片存储 | Cloudflare R2（S3 兼容） | — | 无出网流量费，学生项目成本最优 |
| 图片处理 | 浏览器端压缩 + 服务端缩略图 | — | 省流量、省存储 |
| 限流/缓存 | Upstash Redis | — | 免费额度够用，Serverless 友好 |
| 客户端数据 | TanStack Query（仅客户端态） | 5.x | 消息轮询、无限滚动 |
| 国际化 | next-intl | latest | 中/英双语 |
| 测试 | Vitest + Playwright | latest | 单元 + 端到端 |
| 监控 | Sentry + Vercel Analytics | — | 错误追踪 + 基础数据 |
| CI/CD | GitHub Actions + Vercel | — | 推 main 自动部署 |
| 包管理 | pnpm | 9.x | 快、省磁盘 |

### 2.2 明确不用（以及为什么）

| 不用 | 原因 |
|---|---|
| 微信/支付宝 SDK | 马来西亚线下支付生态不同，且不做资金流 |
| 担保支付 / 第三方托管 | 合规成本高，MVP 无必要 |
| 微服务 / Docker 编排 | 单应用足够，运维复杂度是净负担 |
| GraphQL | REST 端点数量可控，RSC 直查数据库更省事 |
| Elasticsearch | PostgreSQL 全文检索 + `pg_trgm` 足够 |
| 自建服务器（VPS） | Serverless 免运维，免费额度覆盖 MVP |
| 推荐算法 / 向量检索 | 供给量级不到，纯属过度设计 |
| 自研图片 CDN | R2 + Cloudflare 免费流量 |

---

## 3. 前端方案

### 3.1 渲染策略（按页面区分）

| 页面 | 策略 | 理由 |
|---|---|---|
| `/` 首页 | RSC + `revalidate: 60`（ISR） | 高流量、可容忍 1 分钟延迟 |
| `/search` | RSC，动态 | 依赖 query 参数 |
| `/category/[slug]` | RSC + ISR 60s | 同上 |
| `/item/[id]` | RSC 动态（`no-store`）+ OG 元数据 | 需要实时状态（在售/已售） |
| `/publish`、`/me/*`、`/messages` | 客户端渲染（Protected） | 强交互、需登录 |
| `/admin` | 客户端渲染 + 角色守卫 | 仅管理员 |

**核心原则：能服务端渲染的一律服务端渲染，交互密集的才下沉到客户端。** 二手平台用户大量来自手机、网络一般，首屏速度直接决定留存。

### 3.2 目录结构（关键：按 feature 分模块）

```
um-trade/
├─ prisma/
│  ├─ schema.prisma
│  ├─ migrations/
│  └─ seed.ts                      # 种子数据：类目、取货点、测试用户
├─ src/
│  ├─ app/
│  │  ├─ layout.tsx                 # 根布局（字体、主题、Toaster）
│  │  ├─ page.tsx                   # 首页
│  │  ├─ globals.css
│  │  ├─ (public)/                  # 无需登录的分组
│  │  │  ├─ search/page.tsx
│  │  │  ├─ category/[slug]/page.tsx
│  │  │  ├─ item/[id]/page.tsx
│  │  │  └─ u/[userId]/page.tsx
│  │  ├─ (auth)/
│  │  │  ├─ login/page.tsx
│  │  │  └─ register/page.tsx
│  │  ├─ (protected)/               # 需要登录的分组（layout 里做守卫）
│  │  │  ├─ publish/page.tsx
│  │  │  ├─ me/
│  │  │  │  ├─ items/page.tsx
│  │  │  │  ├─ favorites/page.tsx
│  │  │  │  ├─ orders/page.tsx
│  │  │  │  └─ settings/page.tsx
│  │  │  └─ messages/
│  │  │     ├─ page.tsx
│  │  │     └─ [conversationId]/page.tsx
│  │  ├─ admin/
│  │  │  ├─ layout.tsx              # 管理员守卫
│  │  │  ├─ page.tsx                # 看板
│  │  │  ├─ items/page.tsx          # 商品审核
│  │  │  └─ reports/page.tsx        # 举报处理
│  │  └─ api/                       # Route Handlers（见 §4.2）
│  ├─ features/                     # ★ 按业务域分模块，前端+领域逻辑内聚
│  │  ├─ auth/
│  │  │  ├─ components/
│  │  │  ├─ hooks/use-session.ts
│  │  │  ├─ server/actions.ts
│  │  │  └─ schema.ts               # Zod
│  │  ├─ items/
│  │  │  ├─ components/
│  │  │  │  ├─ item-card.tsx
│  │  │  │  ├─ item-grid.tsx
│  │  │  │  ├─ item-form.tsx
│  │  │  │  ├─ item-detail.tsx
│  │  │  │  └─ image-uploader.tsx
│  │  │  ├─ server/
│  │  │  │  ├─ queries.ts           # 读（RSC 直接调用）
│  │  │  │  └─ service.ts           # 写（业务规则 + 事务）
│  │  │  ├─ hooks/
│  │  │  └─ schema.ts
│  │  ├─ messages/
│  │  ├─ favorites/
│  │  ├─ orders/
│  │  ├─ reviews/
│  │  ├─ reports/
│  │  └─ admin/
│  ├─ components/
│  │  ├─ ui/                        # shadcn 原子组件（无业务）
│  │  ├─ layout/                    # Header / BottomNav / Footer
│  │  └─ common/                    # EmptyState / Loading / ErrorBoundary
│  ├─ lib/
│  │  ├─ prisma.ts                  # Prisma 单例（防热重载多实例）
│  │  ├─ auth.ts                    # JWT 签发/校验、session 读取
│  │  ├─ redis.ts                   # Upstash 客户端
│  │  ├─ r2.ts                      # 预签名 URL
│  │  ├─ mail.ts                    # Resend 封装
│  │  ├─ rate-limit.ts
│  │  ├─ errors.ts                  # 统一错误码
│  │  ├─ zones.ts                   # 取货点常量枚举
│  │  └─ utils.ts
│  ├─ i18n/
│  │  ├─ request.ts
│  │  └─ messages/{zh.json,en.json}
│  ├─ middleware.ts                 # 路由守卫 + 限流入口 + i18n
│  └─ types/
├─ tests/
│  ├─ e2e/                          # Playwright
│  └─ unit/                         # Vitest
├─ .env.example
├─ .github/workflows/ci.yml
├─ next.config.ts
├─ tailwind.config.ts
└─ package.json
```

**为什么按 `features/` 而不是按 `components/ + pages/`？**
因为"商品"这个业务域里，卡片组件、发布表单、Zod 校验、读写服务天然是一伙的。把它们放一起，改一个需求只动一个目录；按技术分层则要跳 5 个文件夹。v3 拆分微服务时，`features/items` 可以直接搬走。

### 3.3 状态管理分层

| 状态类型 | 方案 |
|---|---|
| 服务端数据（商品列表、详情） | RSC 直接查询 / Server Actions 变更后 `revalidatePath` |
| 客户端强交互数据（消息轮询、无限滚动） | TanStack Query |
| 会话信息 | `middleware` 解析 Cookie → 注入 `SessionProvider` |
| 表单状态 | react-hook-form |
| 筛选条件（搜索页） | URL Search Params（可分享、可后退） |

> **禁止**：把所有接口数据塞进 Redux/Zustand 全局 store。这个项目里没有那么多跨页共享的客户端状态。

### 3.4 前端关键实现细节

**a) 图片上传流程（重要）**

```
用户选图
  → 客户端压缩（browser-image-compression，限制长边 1600px、<500KB）
  → 请求 /api/uploads/presign 拿预签名 URL
  → 浏览器直传 Cloudflare R2（不经过我们的服务器！）
  → 拿到 objectKey，随表单提交
  → 服务端只存 key，展示时拼接 CDN 域名
```

好处：绕过 Vercel 的请求体大小限制（4.5MB）、不消耗服务器带宽、上传快。

**b) 移动端优先**

UM 学生几乎全用手机。设计规范：

- 底部固定导航栏（首页 / 搜索 / 发布 / 消息 / 我的）
- 商品卡片：2 列网格（`grid-cols-2`），桌面端 `sm:grid-cols-3 lg:grid-cols-4`
- 所有可点区域 ≥ 44px
- 发布按钮做成醒目的悬浮圆形按钮

**c) 分享卡片（增长关键）**

`/item/[id]` 必须用 Next 的 `generateMetadata` 输出 OG 图（商品首图 + 价格 + 取货点）。学生把链接转发到 WhatsApp / 微信群时，会显示商品预览图 —— 这是零成本获客。

**d) 双语架构**

- `next-intl`，路由前缀 `/zh/...`、`/en/...`，默认按浏览器语言
- 数据库存**双语字段**：`Category` 表同时存 `nameZh` 和 `nameEn`
- 用户生成内容（商品标题/描述）**不翻译** —— 学生自己写什么就是什么
- 保留 `ms`（马来语）字典位，v2 再补

**e) 性能底线**

| 指标 | 目标 |
|---|---|
| 首屏 LCP（4G） | < 2.5s |
| 商品列表首屏 JS | < 150KB gzip |
| 图片 | 全部 `next/image` + WebP + `loading="lazy"` |
| 首页 | ISR 缓存 60s，命中 CDN |

---

## 4. 后端方案

### 4.1 分层职责

```
Route Handler (/api/xxx)      ← 只做：解析请求、鉴权、Zod 校验、限流、调用 service、包装响应
        ↓
Service (features/*/server)   ← 业务规则、状态机、事务、权限判定  ★所有规则的唯一归属地
        ↓
Prisma Client                 ← 数据访问
        ↓
PostgreSQL
```

**规则：Route Handler 里不写业务逻辑。** 因为同一个业务可能被 API 和 Server Action 两条路径调用，逻辑必须收口在 service 层，否则必然出现两套行为不一致。

### 4.2 API 端点清单

统一前缀 `/api`，统一响应结构：

```jsonc
// 成功
{ "ok": true, "data": { ... } }
// 失败
{ "ok": false, "error": { "code": "ITEM_NOT_FOUND", "message": "商品不存在" } }
```

**认证 Auth**

| 方法 | 路径 | 说明 | 权限 |
|---|---|---|---|
| POST | `/api/auth/send-code` | 发送邮箱验证码（限流 3 次/小时/邮箱） | 公开 |
| POST | `/api/auth/verify-code` | 校验验证码，签发 JWT 到 httpOnly Cookie | 公开 |
| POST | `/api/auth/logout` | 清除 Cookie | 登录 |
| GET | `/api/auth/me` | 获取当前用户 | 登录 |
| PATCH | `/api/auth/me` | 修改昵称/头像/常驻取货点 | 登录 |
| DELETE | `/api/auth/me` | 注销账号（PDPA 合规） | 登录 |

**商品 Items**

| 方法 | 路径 | 说明 | 权限 |
|---|---|---|---|
| GET | `/api/items` | 列表，参数 `q, category, zone, minPrice, maxPrice, condition, sort, cursor` | 公开 |
| POST | `/api/items` | 发布商品 | 登录 |
| GET | `/api/items/:id` | 详情（同时 +1 浏览量，走 Redis 防刷） | 公开 |
| PATCH | `/api/items/:id` | 编辑（仅本人） | 本人 |
| DELETE | `/api/items/:id` | 软删除（仅本人） | 本人 |
| PATCH | `/api/items/:id/status` | 变更状态：`ACTIVE / RESERVED / SOLD / HIDDEN` | 本人 |
| GET | `/api/items/mine` | 我的商品 | 登录 |

**上传 Uploads**

| 方法 | 路径 | 说明 | 权限 |
|---|---|---|---|
| POST | `/api/uploads/presign` | 获取 R2 预签名上传 URL | 登录 |

**收藏 Favorites**

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/favorites` | 我的收藏列表 |
| POST | `/api/favorites` | 收藏（幂等） |
| DELETE | `/api/favorites/:itemId` | 取消收藏 |

**消息 Messages**

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/conversations` | 会话列表（按最后消息时间倒序） |
| POST | `/api/conversations` | 由 `itemId` 创建或复用会话（幂等） |
| GET | `/api/conversations/:id/messages` | 消息分页（游标） |
| POST | `/api/conversations/:id/messages` | 发送消息（含未读数处理） |
| POST | `/api/conversations/:id/read` | 标记已读 |

**评价 Reviews / 举报 Reports**

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/api/reviews` | 交易完成后评价（一单一评，不可重复） |
| GET | `/api/reviews?userId=` | 某用户的评价列表 |
| POST | `/api/reports` | 举报商品/用户 |

**管理 Admin**（全部要求 `isAdmin`）

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/admin/stats` | 看板数据（用户/商品/成交/类目分布） |
| GET | `/api/admin/items?status=PENDING_REVIEW` | 待审商品 |
| PATCH | `/api/admin/items/:id` | 下架 / 删除 / 通过 |
| GET | `/api/admin/reports` | 举报列表 |
| PATCH | `/api/admin/reports/:id` | 处理举报 |

### 4.3 认证与鉴权

**为什么自建而不接 Auth.js？** 因为核心需求是"**只允许 `@siswa.um.edu.my` 域名注册**"，这是单一规则；自建 OTP 只有 200 行代码，比配置 OAuth Provider 更直接可控。

**验证码流程：**

```
1. 用户提交邮箱
2. 服务端正则校验域名：/^[a-z0-9._%+-]+@siswa\.um\.edu\.my$/i
   （同时支持 @um.edu.my 的后缀白名单配置化）
3. 生成 6 位数字码 → 存 Redis：key=auth:code:<email>，TTL 600s
   同 key 记录尝试次数，超过 5 次作废
4. 通过 Resend 发送邮件
5. 用户提交验证码 → 比对 Redis → 命中则删除 key
6. 首次登录自动建 User 记录；非首次则读取
7. 签发 JWT（含 userId、isAdmin），写入 httpOnly + Secure + SameSite=Lax Cookie，7 天有效
8. middleware 在受保护路由校验 JWT，注入用户上下文
```

**限流策略（Upstash Redis 滑动窗口）：**

| 端点 | 限制 |
|---|---|
| 发送验证码 | 3 次 / 小时 / 邮箱 + 10 次 / 小时 / IP |
| 发布商品 | 10 件 / 天 / 用户 |
| 发送消息 | 60 条 / 小时 / 用户 |
| 商品详情 | 300 次 / 分钟 / IP |
| 举报 | 10 次 / 天 / 用户 |

### 4.4 权限矩阵

| 资源 | 游客 | 登录用户 | 商品所有者 | 管理员 |
|---|---|---|---|---|
| 浏览商品列表/详情 | ✅ | ✅ | ✅ | ✅ |
| 发布商品 | ❌ | ✅ | — | ✅ |
| 编辑/下架商品 | ❌ | ❌ | ✅ | ✅ |
| 发私信 | ❌ | ✅ | ✅ | ✅ |
| 查看消息中心 | ❌ | 仅自己会话 | — | ✅（审计） |
| 评价 | ❌ | ✅（需有订单） | ✅ | ✅ |
| 审核 / 处理举报 | ❌ | ❌ | ❌ | ✅ |

### 4.5 核心业务规则（写在 Service 层）

**商品状态机：**

```
        发布
         ↓
   ┌───────────┐  卖家标记预定   ┌──────────┐
   │  ACTIVE   │ ─────────────→ │ RESERVED │
   │  在售中    │ ←───────────── │  已预定   │
   └─────┬─────┘   取消预定      └────┬─────┘
         │                          │
         │ 卖家标记已售 / 买家确认     │
         └──────────┬───────────────┘
                    ▼
              ┌──────────┐
              │   SOLD   │  ← 终态，不可再变
              └──────────┘

   旁路：HIDDEN（卖家主动下架，可恢复）
        REMOVED（管理员违规下架，不可自行恢复）
```

**必须用事务保证的规则：**

| 规则 | 说明 |
|---|---|
| 会话幂等 | 同一 `(itemId, buyerId, sellerId)` 只创建一个 Conversation |
| 评价唯一 | 同一 Order 同一方向只能评价一次 |
| 收藏幂等 | 重复收藏不报错、不产生重复行 |
| 状态不可逆 | `SOLD` 不可回到 `ACTIVE` |
| 不能买自己的商品 | 创建会话时校验 `buyerId !== sellerId` |
| 发布数量配额 | 单用户 `ACTIVE` 商品上限 50 件 |

**违规词过滤：** 发布时对标题+描述做黑名单匹配（代写、代考、烟、酒、处方药、活体宠物、证件等），命中则置为 `PENDING_REVIEW` 转入人工审核。

### 4.6 消息机制演进

| 阶段 | 方案 | 说明 |
|---|---|---|
| v1（MVP） | **轮询**：会话页每 5s 拉取增量，列表页 15s | 实现成本近乎为零，体验够用 |
| v2 | 未读数走 Redis 计数，改为 3s 轮询 | 微调 |
| v3 | WebSocket / SSE 长连接 | 日活破千后再投入 |

> 先别碰实时。校园二手交易不是即时通讯，晚 5 秒回复不会流失用户。

---

## 5. 数据层设计

### 5.1 实体关系

```
User ──1:N── Item ──1:N── ItemImage
 │            │
 │            ├──1:N── Favorite ──N:1── User
 │            │
 │            └──1:N── Conversation ──1:N── Message
 │                       │
 └───────────────────────┘
 │
 ├──1:N── Order ──1:1── Review
 │
 └──1:N── Report
```

### 5.2 表结构要点

**User**
```
id             String  @id @default(cuid())
email          String  @unique          // @siswa.um.edu.my
nickname       String
avatarKey      String?
campusZone     String?                  // 常驻取货点
nationality    String?                  // 可选，用于运营分析（如 CN / ID / BD）
rating         Float   @default(0)      // 冗余字段，评价后重算
reviewCount    Int     @default(0)
isAdmin        Boolean @default(false)
isBanned       Boolean @default(false)
createdAt      DateTime @default(now())
lastLoginAt    DateTime?
deletedAt      DateTime?                // PDPA 软删除
@@index([campusZone])
```

**Item**
```
id             String  @id @default(cuid())
sellerId       String
title          String
description    String  @db.Text
price          Decimal @db.Decimal(10,2)
originalPrice  Decimal? @db.Decimal(10,2)
isFree         Boolean @default(false)
condition      Condition               // NEW / LIKE_NEW / GOOD / FAIR
categoryId     String
pickupZone     String                  // 取货点（枚举常量，非外键，方便改动）
status         ItemStatus @default(ACTIVE)
viewCount      Int     @default(0)
favoriteCount  Int     @default(0)
publishedAt    DateTime @default(now())
soldAt         DateTime?
deletedAt      DateTime?

@@index([status, publishedAt(sort: Desc)])   // 首页瀑布流
@@index([categoryId, status, publishedAt(sort: Desc)])
@@index([pickupZone, status])
@@index([sellerId, status])
@@index([price])
```

**ItemImage**
```
id        String @id @default(cuid())
itemId    String
objectKey String            // R2 的 key，展示时拼 CDN 域名
sortOrder Int    @default(0)
@@index([itemId, sortOrder])
```

**Category**（种子数据，双语）
```
id       String @id @default(cuid())
slug     String @unique        // furniture / kitchen / digital ...
nameZh   String
nameEn   String
icon     String?
sortOrder Int
```

**Conversation**
```
id            String @id @default(cuid())
itemId        String
buyerId       String
sellerId      String
lastMessageAt DateTime @default(now())
@@unique([itemId, buyerId, sellerId])   // ★ 幂等保证
@@index([buyerId, lastMessageAt(sort: Desc)])
@@index([sellerId, lastMessageAt(sort: Desc)])
```

**Message**
```
id             String @id @default(cuid())
conversationId String
senderId       String
content        String? @db.Text
imageKey       String?
isRead         Boolean @default(false)
createdAt      DateTime @default(now())
@@index([conversationId, createdAt])
```

**Order**（交易记录，非支付订单）
```
id          String @id @default(cuid())
itemId      String @unique      // 一件商品只对应一笔成交
buyerId     String
sellerId    String
status      OrderStatus @default(PENDING)   // PENDING / COMPLETED / CANCELLED
completedAt DateTime?
createdAt   DateTime @default(now())
@@index([buyerId, status])
@@index([sellerId, status])
```

**Review**
```
id         String @id @default(cuid())
orderId    String
fromUserId String
toUserId   String
rating     Int                    // 1-5
comment    String? @db.Text
createdAt  DateTime @default(now())
@@unique([orderId, fromUserId])   // ★ 一单一人一评
@@index([toUserId, createdAt(sort: Desc)])
```

**Favorite**
```
id        String @id @default(cuid())
userId    String
itemId    String
createdAt DateTime @default(now())
@@unique([userId, itemId])        // ★ 幂等
@@index([userId, createdAt(sort: Desc)])
```

**Report**
```
id          String @id @default(cuid())
reporterId  String
targetType  ReportTarget           // ITEM / USER / MESSAGE
targetId    String
reason      String
detail      String? @db.Text
status      ReportStatus @default(OPEN)  // OPEN / REVIEWING / RESOLVED / REJECTED
createdAt   DateTime @default(now())
@@index([status, createdAt])
```

### 5.3 搜索方案

| 阶段 | 方案 |
|---|---|
| v1 | `title ILIKE '%q%'` + `pg_trgm` GIN 索引（够用，且支持模糊匹配） |
| v2 | 加 `description` 的 `tsvector` 列 + GIN |
| v3 | 若数据量破十万且需要分词排序，再评估 Meilisearch |

**不要一上来就上 Elasticsearch。**

### 5.4 数据一致性约定

- 冗余计数字段（`viewCount` / `favoriteCount` / `reviewCount`）由 Service 层在事务内更新
- 浏览量走 Redis 累加，定时（每 5 分钟）批量回写数据库，避免高频写库
- 所有删除默认**软删除**（`deletedAt`），管理后台可恢复
- 迁移统一用 `prisma migrate dev` 生成，提交到仓库，禁止直接改线上库

---

## 6. 部署与运维

### 6.1 环境划分

| 环境 | 用途 | 数据库 | 部署方式 |
|---|---|---|---|
| Local | 日常开发 | 本地 Docker Postgres | `pnpm dev` |
| Preview | 每个 PR 自动部署 | Neon 分支库 | Vercel 自动 |
| Production | 线上 | Neon 主库 | 合并 main 自动部署 |

### 6.2 环境变量清单（`.env.example`）

```bash
# 数据库
DATABASE_URL=postgresql://...
DIRECT_URL=postgresql://...          # Prisma 迁移用直连

# 认证
JWT_SECRET=                           # 32 字节随机串
ALLOWED_EMAIL_DOMAINS=siswa.um.edu.my,um.edu.my
SESSION_TTL_DAYS=7

# 邮件
RESEND_API_KEY=
MAIL_FROM="UM Trade <noreply@umtrade.app>"

# 对象存储（Cloudflare R2）
R2_ACCOUNT_ID=
R2_ACCESS_KEY_ID=
R2_SECRET_ACCESS_KEY=
R2_BUCKET=um-trade
R2_PUBLIC_URL=https://img.umtrade.app

# 限流
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=

# 站点
NEXT_PUBLIC_SITE_URL=https://umtrade.app
NEXT_PUBLIC_SITE_NAME=UM Trade

# 监控
SENTRY_DSN=
```

### 6.3 CI/CD 流程

```
开发者 → 开分支 feature/xxx
      → push → GitHub Actions：
          1. pnpm install
          2. tsc --noEmit          类型检查
          3. eslint                代码规范
          4. vitest run            单元测试
          5. prisma validate       校验 schema
      → Vercel 自动生成 Preview URL
      → 开 PR，Review 通过
      → 合并 main → 自动部署 Production
```

**保护规则：** `main` 分支禁止直接 push，必须走 PR；CI 不通过不允许合并。

### 6.4 运维要点

| 项 | 做法 |
|---|---|
| 数据库备份 | Neon 自带 PITR（时间点恢复），保留 7 天 |
| 图片存储 | R2 无出网费；定期清理无引用图片（定时任务，v2） |
| 日志 | Vercel 日志 + Sentry 错误告警 |
| 监控面板 | `/admin` 看板 + Vercel Analytics |
| 域名 | 建议 `umtrade.app` / `umxchange.com`，约 10 美元/年 |
| SSL | Vercel 自动签发 |

---

## 7. 安全与合规

### 7.1 安全清单

| 风险 | 措施 |
|---|---|
| SQL 注入 | 全部走 Prisma 参数化查询，禁止字符串拼 SQL |
| XSS | 用户内容默认转义；`dangerouslySetInnerHTML` 全局禁用 |
| CSRF | Cookie `SameSite=Lax` + 变更类请求校验 Origin |
| 越权 | 每个 Service 方法首行校验资源归属（`sellerId === session.userId`） |
| 暴力破解验证码 | Redis 记录尝试次数，5 次作废 + 全局限流 |
| 恶意上传 | 预签名 URL 限制 MIME 白名单与大小（≤5MB）；展示层只输出图片 |
| 爬虫 | 详情页 IP 限流 + 列表页游标分页（不暴露总数） |
| 依赖漏洞 | GitHub Dependabot 自动提 PR |

### 7.2 PDPA（马来西亚个人数据保护法 2010）合规

| 要求 | 落地方式 |
|---|---|
| 告知收集目的 | `/privacy` 页面，注册页勾选同意 |
| 最小化收集 | 只收邮箱、昵称、可选头像；不收集手机号、身份证 |
| 用户可访问/更正 | `/me/settings` 可查看与修改 |
| 用户可删除 | `DELETE /api/auth/me` → 软删除 + 30 天后硬删除（定时任务） |
| 数据安全 | 传输 TLS；密码类信息不存在（无密码登录）；JWT 密钥仅存环境变量 |
| 数据出境 | 数据库与存储区域选择新加坡（靠近马来西亚，延迟低） |

### 7.3 与大学的关系（避免踩雷）

- ❌ 不使用 UM 校徽、官方字体、官方色彩体系
- ❌ 不宣称"UM 官方平台"
- ✅ 页面底部明确标注：*"Not affiliated with Universiti Malaya. A student-run project."*
- ✅ 邮箱验证仅用于确认学生身份，不向校方索取任何接口权限
- ✅ 上线前若计划大量校内推广，先了解 UM 关于校内商业活动的规定

---

## 8. 测试策略

| 层级 | 工具 | 覆盖内容 |
|---|---|---|
| 单元测试 | Vitest | Service 层业务规则（状态机、权限判定、幂等）、Zod schema、工具函数 |
| 集成测试 | Vitest + 测试库 | API 端点：认证、发布、会话创建、限流 |
| E2E | Playwright | 注册 → 发布 → 搜索 → 私信 → 标记已售 全链路 |
| 手测 | 真机 | iOS Safari + Android Chrome（学生主要机型） |

**测试底线（PR 合并前必须绿）：**
1. 邮箱域名校验（合法/非法/大小写/空格）
2. 未登录访问受保护接口返回 401
3. 非商品所有者编辑商品返回 403
4. 商品状态机非法流转被拒绝
5. 重复收藏 / 重复建会话不产生脏数据
6. 发布违规词商品进入待审

---

## 9. 里程碑排期（6 周 MVP）

### Week 1 — 地基
- [ ] 初始化 Next.js 15 + TS + Tailwind + shadcn/ui
- [ ] 配置 ESLint / Prettier / Husky / GitHub Actions
- [ ] Prisma schema 全量设计 + 首次迁移
- [ ] 种子数据（8 个类目 + 取货点常量 + 管理员账号）
- [ ] R2 / Resend / Upstash 三个外部服务开通与封装
- **交付物**：`pnpm dev` 能跑，数据库表已建，CI 跑通

### Week 2 — 认证
- [ ] 邮箱验证码全流程（发送 / 校验 / JWT 签发）
- [ ] `middleware` 路由守卫 + `SessionProvider`
- [ ] 登录页、注册页、登录后重定向
- [ ] 限流中间件
- **交付物**：可以用 UM 邮箱注册登录并保持会话

### Week 3 — 商品发布
- [ ] R2 预签名上传 + 客户端压缩 + 图片上传组件
- [ ] 发布表单（类目 / 取货点 / 成色 / 价格 / 图片）
- [ ] 我的商品页（编辑 / 下架 / 标记已售）
- [ ] 违规词过滤
- **交付物**：能发布一件带 5 张图的商品，并在"我的商品"里管理

### Week 4 — 浏览与搜索
- [ ] 首页瀑布流（RSC + ISR）
- [ ] 类目页、搜索结果页（筛选 + 游标分页）
- [ ] 商品详情页 + OG 分享卡片
- [ ] 收藏功能
- **交付物**：游客能浏览、搜索、收藏商品

### Week 5 — 沟通与成交
- [ ] 会话创建（幂等）+ 消息列表 + 消息页
- [ ] 轮询未读数 + 底部导航未读角标
- [ ] 订单创建与状态流转（PENDING → COMPLETED）
- [ ] 互评功能
- **交付物**：完整跑通"发布 → 咨询 → 面交 → 标记成交 → 评价"

### Week 6 — 管理后台与上线
- [ ] 管理看板 + 商品审核 + 举报处理
- [ ] 中英双语字典补全
- [ ] 隐私政策 / 使用条款页面
- [ ] Playwright E2E 全链路测试
- [ ] 移动端真机适配打磨
- [ ] 部署上线 + 域名解析 + Sentry 接入
- **交付物**：**正式上线，可以开始冷启动推广**

### 上线后（v1.1+）
- [ ] 批量发布（毕业清仓模式）
- [ ] 降价提醒推送
- [ ] PWA（可加到主屏幕 + 离线壳）
- [ ] 数据看板完善
- [ ] 马来语支持

---

## 10. 成本估算

| 服务 | 免费额度 | MVP 是否够用 | 超量后 |
|---|---|---|---|
| Vercel Hobby | 100GB 带宽/月 | ✅ 够 | $20/月 Pro |
| Neon Postgres | 0.5GB 存储 / 1 项目 | ✅ 够（10 万条记录约 100MB） | $19/月 |
| Cloudflare R2 | 10GB 存储 + 无出网费 | ✅ 够（约 2 万张压缩图） | $0.015/GB/月 |
| Resend | 3000 封/月 | ✅ 够（约 1000 次注册） | $20/月 |
| Upstash Redis | 10K 命令/天 | ⚠️ 临界，需精简 | $0.2/10万命令 |
| Sentry | 5K 错误/月 | ✅ 够 | 免费够用 |
| 域名 | — | — | ~$10/年 |

**结论：MVP 阶段月成本 ≈ 0 元，仅域名年费约 10 美元。** 这也是为什么选 Serverless 而不是买 VPS。

---

## 11. 风险与应对

| 风险 | 等级 | 影响 | 应对 |
|---|---|---|---|
| 学生邮箱验证遇阻（部分院系后缀不同） | 高 | 无法注册，直接卡死 | 域名白名单配置化；备选校园卡人工审核通道 |
| 冷启动无供给 | 高 | 空平台，用户来一次就走 | 运营手动代发 50 件（见策划文案 §9） |
| 纯线下交易发生诈骗 | 中高 | 口碑崩坏 | 强实名 + 互评 + 举报 + 引导在宿舍区/公共场所面交 |
| Resend 邮件进垃圾箱 | 中 | 收不到验证码 | 配置 SPF / DKIM / DMARC；备用 SMTP 通道 |
| 被学校认定违规商业活动 | 中 | 被迫关停 | 不冒用官方身份 + 提前沟通 + 备用品牌名 |
| Upstash 免费额度不够 | 中 | 限流失效或额外费用 | 限流规则精简，只保护高价值端点 |
| 个人开发者精力不足 | 中 | 项目烂尾 | 严格砍 MVP 范围，6 周内必须上线 |
| 图片存储被刷 | 低 | 成本上升 | 预签名 URL 带 5 分钟过期 + 单用户每日上传配额 |

---

## 12. 需求变更控制

为防止项目"越做越大最后做不完"，明确以下规则：

1. **v1 期间冻结新增功能。** 任何新想法记入 `docs/backlog.md`，v1.1 再评估。
2. **变更必须回答三个问题**：能带来多少注册？能带来多少成交？能不能 2 天内做完？三个答不上来就不做。
3. **不做的事写进文档**（见策划文案附录 B），避免反复讨论。

---

## 13. 待你确认的技术决策

| # | 决策点 | 我的建议 |
|---|---|---|
| 1 | 项目名与域名 | 先定名，才好注册域名与写 OG 元数据 |
| 2 | 是否用 TypeScript | ✅ 强烈建议用，Prisma + Zod 收益极大 |
| 3 | 邮箱验证是否可行 | ⚠️ **需要你实测**：用你的 UM 邮箱能否收到外部邮件 |
| 4 | 是否愿意用 Cloudflare R2 | 需要一张能绑卡的账号（免费额度内不扣费） |
| 5 | 开发人力 | 1 人全栈 vs 2 人分工，直接影响 6 周排期是否成立 |
| 6 | 是否需要管理后台 | 建议要（哪怕最简版），否则违规内容无法处理 |

---

## 附录 A：技术选型一句话总结

> **Next.js 15 一体化全栈 + PostgreSQL/Prisma + Cloudflare R2 存图 + 自建邮箱验证码 + Vercel 部署。**
> 前端能 SSR 就 SSR，后端逻辑全部收口在 Service 层，数据库用软删除和幂等唯一约束守住一致性，图片浏览器直传对象存储，实时消息先用轮询。**月成本 0 元，6 周上线。**

## 附录 B：v1 不做的功能清单（防止范围蔓延）

- ❌ 担保支付 / 资金托管
- ❌ 快递物流对接
- ❌ 实时聊天（WebSocket）
- ❌ 出价 / 竞价系统
- ❌ 推荐算法
- ❌ 直播 / 短视频
- ❌ 移动原生 App
- ❌ 多校扩展（先只做 UM）
- ❌ 复杂运营后台（数据报表、A/B 测试）
- ❌ 第三方登录（Google / 微信）
