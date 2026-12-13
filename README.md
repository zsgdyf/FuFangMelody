# ♪ PianoOMR · 钢琴五线谱读谱 & 音准比对系统 (FuFangMelody)

![Vue 3](https://img.shields.io/badge/Vue%203-3.5-4FC08D?style=for-the-badge&logo=vuedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.x-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![OpenSheetMusicDisplay](https://img.shields.io/badge/OSMD-Sheet%20Music-06B6D4?style=for-the-badge)

> **PianoOMR (FuFangMelody)** 是一款面向音乐爱好者和钢琴学习者的现代智能化五线谱视奏、简谱对照与实时麦克风音准跟练系统。

---

## ✨ 核心功能亮点

### 1. 🎼 智能五线谱读谱 & 双向实时对照轴
- **标准 MusicXML 深度解析**：支持解析标准 `MusicXML`（`.xml` / `.musicxml`）乐谱文件，自动提取调号（支持首调简谱换算）、速度（BPM）、重升/重降变音与真实节拍时值，并支持和弦及双谱表主旋律与光标精准对齐；同时支持上传五线谱图片进行原图对照预览（演示读谱模式）。
- **高精矢量排版**：基于 `OpenSheetMusicDisplay (OSMD)` 实时渲染无限排版五线谱，支持自定义放大缩小。
- **简谱与科学音名流水线**：自动将五线谱音符解构为下方的横向实时对照轴，同步显示音序、节拍时值、首调简谱数字与科学音名（如 `C4`、`E4`）。
- **即时试听与真正的双向光标联动**：点击下方任意音符卡片，或**直接点击五线谱上的 SVG 音符**，均可通过 Web Audio 钢琴合成音色即时发声，并双向同步高亮与居中定位。
- **真实节奏示范连播 & 倍速切换**：依据乐谱真实拍数与 BPM 一键示范全曲旋律，支持 `0.75x / 1.0x / 1.25x` 倍速调节。

### 2. 🎙️ 麦克风音频测音跟练系统
- **实时音频频高检测**：基于 Web Audio API 与高精度自相关算法（Pitchy），捕获麦克风演奏或人声，实时识别最近 MIDI 音高、对应调号简谱、频率（Hz）与音分偏移（Cents）。
- **环境底噪门限可调**：内置拾音能量条与可实时调节的底噪门限滑块，适配不同环境噪音与弱音灵敏度需求。
- **双模式运行**：
  - **跟练通关模式 (Practice Mode)**：按音名 + 音分容差（`±20 cents`）及稳定性二次确认自动判定过关，实时统计连击数（COMBO）、最高连击、**准确率（Accuracy）**与进度，支持防长音连跳冷却与通关礼花特效。
  - **自由评测模式 (Free Mode)**：完全解除乐谱目标音锁定，自由演奏或练唱即可在调音表盘实时查看当前音高与音分偏差。

### 3. 🎹 全音域互动虚拟钢琴键盘
- **88 键全音域切区 & 自动跟随**：支持标准 88 键范围（`A0`–`C8`）手动高低八度切区，当乐谱目标音超出当前可视窗口时自动平移跟随。
- **多端交互与键盘快捷键**：支持鼠标、移动端触控（Pointer 事件防双触发）以及**电脑键盘快捷弹奏**（`A W S E D F T G Y H U J K O L P ;`），并可自由开关琴键键位提示。

### 4. 💎 现代深色 UI/UX 设计
- 采用深色模式与玻璃拟态（Glassmorphism）界面风格，搭配 `Lucide` 矢量图标。
- 响应式布局，兼顾桌面大屏与移动端浏览及交互体验。

---

## 🚀 快速上手与运行

### 环境要求
- Node.js >= 20.19+ 或 22.12+

### 1. 安装依赖
```bash
npm install
```

### 2. 启动本地开发服务器
```bash
npm run dev
```
启动后在浏览器打开终端输出的地址（通常为 `http://localhost:5173/`）。

### 3. 类型检查与生产构建
```bash
npm run build
```
构建成功后的静态资源将输出至 `dist/` 目录。

---

## 🛠️ 技术栈
- **核心框架**：Vue 3 (`<script setup>`) + TypeScript
- **构建工具**：Vite 8 + Vue TSC
- **五线谱渲染**：OpenSheetMusicDisplay (OSMD)
- **音高识别与合成**：Pitchy + Web Audio API
- **图标与交互特效**：Lucide Vue Next + Canvas Confetti

---

## 🗺️ 后续规划 (Roadmap)
- [ ] 支持 `.mxl` 压缩格式乐谱包的浏览器端自动解压与解析
- [ ] 接入真实五线谱图片 OMR（光学乐谱识别）引擎/接口，替代当前前端演示读谱模式

---

## 📄 开源说明
本项目开放源码，欢迎提交 Issue 和 Pull Request 一起完善体验。
