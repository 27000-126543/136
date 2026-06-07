# 武林门派经营与武林争霸系统

## 项目概述

这是一个多人在线武侠门派经营与武林争霸系统，支持数千玩家同时在线，包含完整的门派经营、弟子培养、建筑升级、武学修炼、任务发布、门派战争、交易市场、报告统计等核心功能。

## 技术架构

```
┌─────────────────────────────────────────────────────────────────┐
│                        客户端                          │
│  React 18 + TypeScript + Ant Design + ECharts      │
│  Zustand 状态管理 + Socket.io 实时通信                 │
└────────────────────────────┬────────────────────────────┘
                             │
                             │ HTTP/WebSocket
                             │
┌────────────────────────────┴────────────────────────────┐
│                    负载均衡层 (Nginx)               │
│              支持多节点部署，处理数千并发                │
└────────────────────────────┬────────────────────────────┘
                             │
┌────────────────────────────┴────────────────────────────┐
│                    应用服务层                         │
│  Node.js + TypeScript + Express + Socket.io        │
│  多节点部署，Redis Adapter 实现会话共享               │
└────────────────────────────┬────────────────────────────┘
                             │
          ┌────────────────┴────────────────┐
          │                                 │
┌─────────▼─────────┐             ┌────────▼──────────┐
│   Redis 缓存层      │             │  PostgreSQL 存储层 │
│  - 实时数据      │             │  - 持久化数据    │
│  - 排行榜        │             │  - 用户/门派/弟子  │
│  - 任务进度      │             │  - 交易/战报     │
│  - 会话管理      │             │  - 周报告         │
│  - Pub/Sub       │             │  - 价格历史       │
└───────────────────┘             └────────────────────┘
```

## 核心功能模块

### 1. 门派系统
- 创建/加入门派
- 设定门派宗旨和武学风格
- 自动计算收徒门槛（基于声望和战力）
- 弟子招收与管理
- 弟子叛逃机制（忠诚度<20时触发）
- 功法泄露机制

### 2. 建筑系统
- 练功房：提升武学修炼速度
- 藏经阁：提高功法领悟成功率
- 炼丹房：增加丹药产出和品质
- 演武场：提升实战经验获取
- 全员贡献银两和材料升级

### 3. 修炼系统
- 三种武学：内功、拳法、剑法
- 修炼成功率计算（天赋+师父等级+藏经阁加成）
- 走火入魔机制（失败30%概率，减10%气血）
- 战力自动计算

### 4. 任务系统
- 三种任务：护送、寻宝、刺杀
- 实时位置和进度更新
- 按贡献分配奖励

### 5. 门派战系统
- 实时对战
- 攻防优势计算（总战力+弟子数+建筑等级）
- 详细战报（个人杀敌和损失）

### 6. 交易系统
- 功法秘籍和稀有丹药交易
- 近7天价格建议
- 全服公告
- 江湖悬赏事件

### 7. 报告系统
- 每周自动生成发展报告
- 弟子成长曲线
- 建筑贡献排名
- 任务收益折线图
- 战力雷达图
- PDF导出

### 8. 排行榜系统
- 门派声望榜
- 弟子平均等级榜
- 门派战胜率榜
- 门派总战力榜
- 支持查看他人门派布局

## 快速开始

### 环境要求

- Node.js >= 18+
- PostgreSQL >= 16+
- Redis >= 7+
- npm >= 9+

### 测试账号

数据库初始化后，可使用以下账号登录：

| 用户名 | 密码 | 角色 | 门派 |
|--------|------|------|------|
| admin | 123456 | 武林盟主 | 华山派掌门 |
| player1 | 123456 | 令狐冲 | 日月神教教主 |
| player2 | 123456 | 岳不群 | 峨眉派掌门 |
| player3 | 123456 | 任盈盈 | 武当派掌门 |
| player4 | 123456 | 东方不败 | 少林派掌门 |

### 本地开发

1. 启动数据库服务
```bash
docker-compose up -d postgres redis
```

2. 安装依赖
```bash
npm install
```

3. 初始化数据库
```bash
cd server
npm run db:init
```

4. 启动后端服务
```bash
npm run dev:server
```

5. 启动前端服务
```bash
npm run dev:client
```

6. 访问应用
- 前端: http://localhost:3000
- 后端API: http://localhost:3001

### Docker 一键部署

```bash
# 一键启动所有服务（数据库、后端、前端）
docker-compose up -d

# 初始化数据库（首次启动需要）
docker-compose exec server npm run db:init
```

访问: http://localhost:8080

## 项目结构

```
.
├── server/                    # 后端服务
│   ├── src/
│   │   ├── config/         # 配置文件
│   │   ├── models/         # 数据模型
│   │   ├── services/       # 业务服务
│   │   ├── routes/           # API路由
│   │   ├── middleware/     # 中间件
│   │   ├── utils/           # 工具函数
│   │   ├── socket/          # Socket.io
│   │   ├── cron/            # 定时任务
│   │   └── index.ts        # 入口文件
│   └── package.json
├── client/                    # 前端应用
│   ├── src/
│   │   ├── components/      # 组件
│   │   ├── pages/           # 页面
│   │   ├── services/        # API服务
│   │   ├── store/          # 状态管理
│   │   ├── utils/           # 工具函数
│   │   ├── types/           # 类型定义
│   │   └── main.tsx       # 入口文件
│   └── package.json
│   └── vite.config.ts
├── shared/                    # 共享类型
│   ├── types.ts
│   └── constants.ts
├── docker-compose.yml
└── package.json
└── README.md
```

## API 文档

### 认证接口

- `POST /api/auth/register` - 用户注册
- `POST /api/auth/login` - 用户登录
- `POST /api/auth/logout` - 用户登出
- `GET /api/auth/me` - 获取当前用户信息

### 门派接口

- `POST /api/sect/create` - 创建门派
- `POST /api/sect/join` - 加入门派
- `GET /api/sect/list` - 获取门派列表
- `GET /api/sect/my-sect` - 获取我的门派
- `GET /api/sect/:sectId` - 获取门派详情
- `POST /api/sect/recruit` - 招收弟子
- `POST /api/sect/disband` - 解散门派

### 建筑接口

- `GET /api/cultivation/buildings` - 获取门派建筑
- `POST /api/cultivation/buildings/:buildingId/contribute` - 贡献建筑
- `POST /api/cultivation/buildings/:buildingId/upgrade` - 升级建筑

### 修炼接口

- `GET /api/cultivation/skills` - 获取功法列表
- `POST /api/cultivation/skills/create` - 创建功法
- `POST /api/cultivation/disciples/:discipleId/cultivate` - 开始修炼
- `POST /api/cultivation/disciples/:discipleId/practice` - 练习功法

### 任务接口

- `POST /api/tasks/publish` - 发布任务
- `GET /api/tasks` - 获取任务列表
- `POST /api/tasks/:taskId/accept` - 接取任务
- `POST /api/tasks/:taskId/progress` - 更新任务进度
- `POST /api/tasks/:taskId/complete` - 完成任务

### 门派战接口

- `POST /api/wars/declare` - 宣战
- `POST /api/wars/:warId/accept` - 接受挑战
- `GET /api/wars/active` - 获取进行中的战斗
- `GET /api/wars/:warId/report` - 获取战报

### 交易接口

- `POST /api/trade/list` - 上架物品
- `POST /api/trade/buy` - 购买物品
- `GET /api/trade/market` - 获取市场列表
- `GET /api/trade/price-suggestion` - 获取价格建议

### 排行榜接口

- `GET /api/leaderboards/sect-reputation` - 门派声望榜
- `GET /api/leaderboards/sect-power` - 门派战力榜
- `GET /api/leaderboards/war-winrate` - 门派战胜率榜
- `GET /api/leaderboards/disciple-level` - 弟子等级榜

## 性能优化

### 缓存策略

- **热点数据缓存5分钟
-战斗属性缓存1小时
-排行榜缓存5分钟
-价格建议缓存1小时

### 数据库优化

- 所有常用查询字段创建索引
- 复杂查询使用复合索引
- 部分索引优化特定查询
- 定期ANALYZE更新统计信息

### 实时通信优化

- Socket.io 使用 Redis Adapter 支持多节点
- 消息按房间广播
-心跳检测保持连接活跃

### 高并发处理

- 连接池配置
- 异步处理非关键操作
- 批量操作减少数据库访问
- 消息队列处理高耗时任务

## 测试

```bash
# 运行所有测试
cd server
npm test

# 运行特定测试
npm test -- gameLogic.test.ts

# 查看测试覆盖率
npm test -- --coverage
```

## 部署

### 生产环境部署

```bash
# 构建
npm run build

# 启动服务
npm start
```

### 环境变量

参考 `server/.env.example` 配置环境变量。

## 许可证

MIT License
