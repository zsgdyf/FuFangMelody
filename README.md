# ♪ PianoOMR · 钢琴五线谱读谱 & 音准比对系统 (FuFangMelody)

![Vue 3](https://img.shields.io/badge/Vue%203-3.5-4FC08D?style=for-the-badge&logo=vuedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.x-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![OpenSheetMusicDisplay](https://img.shields.io/badge/OSMD-Sheet%20Music-06B6D4?style=for-the-badge)

> **PianoOMR (FuFangMelody)** 是一款面向音乐爱好者和钢琴学习者的现代智能化五线谱视奏、简谱对照与实时麦克风音准听音练习系统。

---

## ✨ 核心功能亮点

### 1. 🎼 智能五线谱读谱 & 实时对照轴
- **多格式上传兼容**：支持解析五线谱图片以及标准的 `MusicXML` / `.xml` / `.mxl` 乐谱文件。
- **高精矢量排版**：基于 `OpenSheetMusicDisplay (OSMD)` 实时渲染无限排版五线谱，支持自定义放大缩小。
- **简谱与科学音名流水线**：自动将五线谱音符解构为下方的实时对照流水轴，同步显示简谱数字与科学音名（如 `C4`、`E4`）。
- **即时试听与光标双向联动**：点击下方任意音符卡片，系统通过 Web Audio 高清钢琴合成音色即时试听发声，并直接同步定位五线谱上的绿色耀目高亮光标。
- **全曲示范连播**：支持一键自动播放全曲旋律示范，动态跟从音符进度。

### 2. 🎙️ 麦克风音频测音跟练系统
- **实时音频频高检测**：基于 Web Audio API 与高精度自相关算法（Pitchy），从麦克风捕获用户演奏或练唱音频，精确识别 MIDI Note 与音分偏移。
- **双模式运行**：
  - **跟练通关模式 (Practice Mode)**：随着乐曲进度自动监测每个音符，音准通过后自动向后推进，计算连击数（COMBO）与通过进度，通关触发礼花特效。
  - **自由评测模式 (Free Mode)**：自由演奏，调音表盘实时显示当前音高偏差。

### 3. 🎹 互动式虚拟黑白钢琴键盘
- 内置现代高质感虚拟黑白钢琴键盘，高亮指引当前目标音符位置。
- 支持鼠标/触控交互弹奏，可用于无乐器环境下的指法演练与听音对准。

### 4. 💎 极感现代 UI/UX 设计
- 采用深色模式与玻璃拟态（Glassmorphism）高质感界面风格。
- 极速响应式布局，兼顾桌面大屏显示与移动设备体验。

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
启动后在浏览器打开 console 输出的地址（通常为 `http://localhost:5173/`）。

### 3. 构建生产版本
```bash
npm run build
```
构建成功后的静态资源将输出至 `dist/` 目录。

---

## 🛠️ 技术栈
- **核心框架**：Vue 3 (`<script setup>`) + TypeScript
- **构建工具**：Vite 8 + Vue TSC
- **五线谱渲染**：OpenSheetMusicDisplay (OSMD)
- **音高识别与处理**：Pitchy + Web Audio API
- **交互特效**：Canvas Confetti

---

## 📄 开源说明
本项目开放源码，欢迎提交 Issue 和 Pull Request 一起完善体验。
