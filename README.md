# 坦克前线 Web 版

坦克前线的本地网页预览版：React + Vite + Canvas。它保留原版的基地防守、敌人波次、3 个关卡、暂停、静音和重新开始流程，并使用生成的透明战车/基地/墙体资产作为视觉表现。

## 本地预览

```powershell
npm install
npm run dev
```

打开终端显示的本地地址，默认是 `http://127.0.0.1:5173/`。

## 操作

- `WASD` 或方向键：移动
- `Space`：射击
- `P`：暂停 / 继续
- `M`：静音
- `Enter`：开始任务 / 进入下一关
- `H`：操作说明
- `R`：失败或通关后重新开始
- `Esc`：返回菜单

## 验证

```powershell
npm test -- --run
npm run build
```

页面使用浏览器 Canvas 绘制碰撞和游戏状态，React 负责任务面板与交互控制；没有后端和网络数据依赖。
