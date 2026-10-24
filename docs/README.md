# UM 校园二手交易平台 —— 文档索引

面向马来亚大学（Universiti Malaya）全体学生的校园二手交易平台。
定位：**校园版闲鱼**——3 公里交易半径、本校学生实名、面交自提、不做资金流与物流。

## 文档

| 文档 | 内容 | 状态 |
|---|---|---|
| [01-product-plan.md](./01-product-plan.md) | 背景、用户画像、功能设计、运营冷启动、商业模式、Roadmap | ⚠️ 讨论稿（商业视角，需改为可持续视角） |
| [02-engineering-plan.md](./02-engineering-plan.md) | 总体架构、技术选型、前端方案、后端方案、数据模型、部署、安全、排期、成本 | ⚠️ 讨论稿 |
| [03-assignment-brief.md](./03-assignment-brief.md) | WIX2002 要求解读、评分细则拆解、AI 政策、差距分析 | ✅ 准确 |
| [04-proposal-draft.md](./04-proposal-draft.md) | **Week 4 提案演示草稿**：标题、问题陈述、SMART 目标、交付物、里程碑、技术需求、限制与排除、干系人与角色、客户评审 | 🔶 待填证据 |

> 项目总览请看仓库根目录的 [`README.md`](../README.md)。

## 交付物

| 文件 | 内容 | 状态 |
|---|---|---|
| `deliverables/WIX2002_Project_Schedule_v1.xlsx` | **项目排期表（WBS）**：6 个工作表 —— WBS 与排期、甘特图、里程碑登记表（M1–M13）、角色分工、说明与假设、**成员工时分配** | 🔶 待填姓名/日期核对 |
| `deliverables/WIX2002_Schedule_v1.md` | 同上内容的 Markdown 版（含文字版甘特图），便于讨论与引用 | ✅ |
| `deliverables/WIX2002_Member_Assignments.md` | **按人分工表**：每个人的完整任务清单、日期、工时、负责的里程碑，以及"本周要做什么" | ✅ 可直接发群里 |
| `deliverables/WIX2002_Project_Proposal_v2.docx` | **Week 4 提案文档**：按评分表补齐 9 个章节（交付物、里程碑、干系人与角色、客户评审），与排期表对齐 | 🔶 两处需填证据数字 |
| `deliverables/WIX2002_Infographic_Work_Split.md` | **信息图分工表**：A1 海报切成 10 块、一人一块、统一规格与样式包、拼版验收清单、5 分钟讲稿分配 | ✅ 可直接发群里 |
| `scripts/build_schedule.py` | 生成排期表与 Markdown 版的脚本 | ✅ |
| `scripts/build_member_assignments.py` | 生成按人分工表的脚本（从同一份 WBS 生成，日期工时保证一致） | ✅ |

## 排期锚点

**Week 1 = 2026-10-12（周一）→ Week 12 结束于 2027-01-01（周五）**
依据：Dr Chiam 备注第 9 条 + 原模板已填日期（Defining 10.12–10.21）双重印证。
Week 13 = 1/4–1/10，Week 14 = 1/11–1/17。**需与 lecturer 核对。**

> ⚠️ **重要**：01 和 02 是 AI 生成的完整章节，**属于 WIX2002 明确禁止提交的内容**（Level 2 AI 政策）。
> 请当作内部头脑风暴材料阅读，定稿前用你们自己的话重写。报告正文、时间线分析、预算分析必须由团队自行完成。

## 三条铁律

1. **不做资金流** —— 平台只做撮合 + 信用 + 沟通，交易线下用现金 / Touch 'n Go / DuitNow。
2. **不做物流** —— 取货点从校园地标枚举中选择，3 公里内面交。
3. **不做推荐算法** —— 早期供给量小，时间倒序 + 分类 + 搜索足够。

## 技术栈一句话

Next.js 15 全栈 + TypeScript + Tailwind + shadcn/ui + PostgreSQL/Prisma + Cloudflare R2 + 自建邮箱验证码，部署在 Vercel。MVP 月成本 ≈ 0 元，计划 6 周上线。

## 用户范围

全部 UM 学生（国际生 + 本地生），界面中英双语，数据模型预留马来语扩展位。
