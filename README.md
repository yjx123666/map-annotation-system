# 地图标注系统 (Map Annotation System)

Web 端地图标注工具，支持多种底图切换、点/线/面绘制、属性编辑和数据导出。

## 技术栈

- **前端：** Vue 3 + TypeScript + Vite
- **地图：** Leaflet + Leaflet-Geoman
- **状态管理：** Vue Reactivity API

## 功能

- 🗺️ 三种底图切换（高德地图 / OpenStreetMap / 天地图）
- ✏️ 绘制工具：点、线、面、矩形（支持编辑/删除/拖拽）
- 📝 标注属性编辑：名称、描述、颜色、线宽、透明度
- 📂 图层管理：新建/删除图层、切换可见性
- 📥 GeoJSON 数据导出
- 🌙 深色模式自动适配

## 快速开始

```bash
npm install
npm run dev
```

浏览器打开 `http://localhost:5173`

## 项目结构

```
src/
├── components/
│   ├── MapView.vue         # 地图主组件
│   ├── ToolBar.vue         # 顶部工具栏
│   ├── PropertyPanel.vue   # 属性编辑面板
│   └── LayerPanel.vue      # 图层管理面板
├── stores/
│   └── annotationStore.ts  # 标注状态管理
├── types/
│   └── index.ts            # TypeScript 类型
├── App.vue                 # 主布局
├── main.ts                 # 入口
└── style.css               # 全局样式
```

## 开发计划

- [x] P1: 前端地图展示 + 绘制工具
- [ ] P2: 后端 API + 数据库 (FastAPI + PostgreSQL + PostGIS)
- [ ] P3: 前后端联调 + 属性编辑
- [ ] P4: 进阶功能（图层/空间查询/导出）
- [ ] P5: 部署 + 文档 + 优化
