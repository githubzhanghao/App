# 理发店 SaaS MVP

Multi-tenant barbershop queue + membership system:

| Path | Stack |
|------|--------|
| `server/` | Node.js + Express + TypeScript + SQLite |
| `admin/` | Vite + React + Ant Design（技术方 SaaS 后台） |
| `miniprogram/` | 原生微信小程序（顾客 / 店长） |

需求依据项目文档；库表约定见 [`docs/db-conventions.md`](./docs/db-conventions.md)。

## Quick start

```bash
npm install
cp server/.env.example server/.env   # optional; defaults work for local
npm run db:migrate
npm run db:seed
npm run dev:server   # http://localhost:3000
npm run dev:admin    # http://localhost:5173 (proxies /api → :3000)
```

Seeded SaaS login: **admin / admin123**

Demo store: **示例理发店**，老板手机 `13800138000`。启动后可在 API 或 admin 详情里看到 `checkout_code`。

### 小程序

1. 用微信开发者工具打开 `miniprogram/`
2. 详情 → 本地设置 → 勾选「不校验合法域名」
3. 按需改 `miniprogram/utils/config.js` 的 `API_BASE`
4. 登录页调用 `wx.login` → 服务端 `jscode2session`；**首次**须录入手机号，之后 openid 命中且已有手机号则自动登录
5. 登录后按角色直达：老板/管理员 → 排队首页；顾客 → **理发 / 烫染**（点选即取号，进排队页）；扣次仅通过门店扣次码进入 `pages/customer/checkout/checkout`（先确认再扣）
6. 本地未配置微信凭证时服务端可走开发回退；生产由 Cursor App Secrets 注入 `WECHAT_APP_ID` / `WECHAT_APP_SECRET`
7. **门店码（进店取号）** 与 **扣次码** 分开：
   - 门店码 → `pages/customer/take/take?tenantId=<storeId>`（扫后绑定门店，直接选理发/烫染，不会再提示扫店）
   - 扣次码 → `pages/customer/checkout/checkout?checkoutCode=<CHK-…>`

### 微信开发者工具模拟门店码

1. 详情 → 本地设置 → 不校验合法域名  
2. 编译模式 → 添加：
   - 启动页面：`pages/customer/take/take`
   - 启动参数：`tenantId=<从 seed 日志或 SaaS 门店详情复制的 id>`
3. 编译后应落到理发/烫染；点选即入队，**不会**再出现「请先扫门店码」

## Env vars (`server/.env`)

| Var | Meaning |
|-----|---------|
| `PORT` | API port (default `3000`) |
| `JWT_SECRET` | JWT signing secret |
| `DATABASE_PATH` | SQLite file path |
| `WECHAT_APP_ID` / `WECHAT_APP_SECRET` | 小程序凭证（App Secrets；勿提交仓库） |
| `WECHAT_MOCK` | `true` 强制 mock；未设且无凭证时默认 mock |
| `SEED_SAAS_USER` / `SEED_SAAS_PASSWORD` | 种子 SaaS 账号 |

## MVP coverage

- **A** 微信登录（真实 code2session + mock 回退）+ 手机号首次绑定 + 角色分流 + 门店上下文  
- **B** 取号 / 我的排队 / 会员 / 自助扣次  
- **C** 排队主时间线 + 过号列 / 完成 / 充值 / 套餐 / 扣次码 / 今日流水撤销 / 加管理员 / 用户列表  
- **D** 租户档案（地址、入住费、年费、到期）/ 启停 / 设老板 / SaaS 登录 / 服务与套餐模板 / 租户数据查询  
- **E** 全店一队、烫染不扣次、自助扣次出队、次数不足提示、充值只记账、多租户隔离  

未做（按需求 F）：微信支付、分理发师排队、预约、营销券、跨店通卡。
