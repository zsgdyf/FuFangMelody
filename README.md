# ♪ PianoOMR · 钢琴五线谱读谱 & 音准比对系统 (FuFangMelody)

![Vue 3](https://img.shields.io/badge/Vue%203-3.5-4FC08D?style=for-the-badge&logo=vuedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-6.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-8.x-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![OpenSheetMusicDisplay](https://img.shields.io/badge/OSMD-Sheet%20Music-06B6D4?style=for-the-badge)

> **PianoOMR (FuFangMelody)** 是一款面向音乐爱好者和钢琴学习者的现代智能化五线谱视奏、简谱对照与实时麦克风音准跟练系统。

---

## ✨ 核心功能亮点

### 1. 🎼 智能五线谱读谱 & 双向实时对照轴
- **标准 MusicXML & `.mxl` 压缩包深度解析**：
  - 支持直接上传 `.xml`、`.musicxml` 以及 **`.mxl` 压缩格式乐谱包**（浏览器端基于 `JSZip` 按 `META-INF/container.xml` 规范自动解压，同时支持无 `container.xml` 的非标准压缩包兜底扫描与 UTF-8 / UTF-16 BOM 编码自适应解码）。
  - 自动提取调号（支持首调简谱换算）、速度（BPM）、重升/重降变音与真实节拍时值，并支持和弦及双谱表主旋律与光标精准对齐。
  - 支持上传五线谱图片进行原图对照预览（演示读谱模式，可根据文件名自动匹配《致爱丽丝》《欢乐颂》《圣诞歌》等演示曲目）。
- **高精矢量排版**：基于 `OpenSheetMusicDisplay (OSMD)` 实时渲染无限排版五线谱，支持 `60%–200%` 自定义放大缩小。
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

### 4. 💎 现代深浅双主题 UI/UX 设计
- **深色霓虹 / 浅色音乐厅双主题切换**：顶栏一键切换深色与浅色主题，通过语义化 CSS 变量全面适配所有面板、卡片与调音仪表盘，并支持 `localStorage` 本地偏好持久化与首屏防闪烁加载。
- 采用玻璃拟态（Glassmorphism）界面风格与 `Lucide` 矢量图标，响应式布局兼顾桌面大屏与移动端交互体验。

---

## 🎵 内置示例曲目与文件支持

### 预置演示曲单（顶栏下拉直选）
| 曲目名称 | 难度 | 调号 / 速度 | 乐谱特点 |
| :--- | :--- | :--- | :--- |
| **《小星星》主题旋律** | 新手 | C大调 · 108 BPM | 4 小节 14 音，自然音阶入门与麦克风快速测音首选 |
| **《欢乐颂》完整主题旋律** | 进阶 | C大调 · 116 BPM | 完整 16 小节 62 音，包含原版附点四分/八分切分与 B 段对比乐句 |
| **《圣诞歌（铃儿响叮当）》** | 新手 | C大调 · 124 BPM | 完整 16 小节 51 音，涵盖全音符、二分、附点四分与八分欢快节奏 |

### 支持上传的文件格式
- **标准乐谱文件**：`.xml`、`.musicxml`、`.mxl`（浏览器端自动解压，无需手动解包）
- **五线谱图片（演示读谱对照）**：`.png`、`.jpg`、`.jpeg`、`.webp`（保留原图切换对照，文件名含 `爱丽丝`/`elise`、`欢乐颂`/`joy`/`ode`、`圣诞`/`铃儿`/`christmas`/`jingle` 时匹配对应演示乐谱）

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

## 📁 项目结构

```text
src/
├── components/
│   ├── AppHeader.vue            # 顶部导航栏（乐谱上传、选曲、模式、深浅主题切换、麦克风控制）
│   ├── AppAlerts.vue            # 全局操作提示与错误通知栏
│   ├── PracticeStatsGrid.vue    # 跟练模式四卡片统计（模式、连击/准确率、进度、重置）
│   ├── SheetMusicViewer.vue     # OSMD 五线谱渲染、原图对照、示范连播与双向联动简谱轴
│   ├── PitchTunerGauge.vue      # 实时音高比对与音分指针调音仪表盘
│   └── VirtualPianoKeyboard.vue # 88 键全音域可切区互动虚拟钢琴键盘
├── composables/
│   ├── usePitchDetector.ts      # 麦克风采集与 Pitchy 实时频高检测逻辑
│   └── useTheme.ts              # 深/浅色主题状态管理与持久化
└── utils/
    ├── mxlParser.ts             # 浏览器端 .mxl (Compressed MusicXML) 自动解压与编码解码
    ├── omrImageParser.ts        # MusicXML / MXL / 图片演示综合解析入口
    ├── sampleScores.ts          # 内置预置乐谱（小星星、欢乐颂、圣诞歌）
    ├── musicTheory.ts           # 十二平均律、MIDI、调号首调简谱与音高换算核心库
    └── audioPlayer.ts           # Web Audio 钢琴合成发音器
```

---

## 🛠️ 技术栈
- **核心框架**：Vue 3 (`<script setup>`) + TypeScript
- **构建工具**：Vite 8 + Vue TSC
- **五线谱渲染**：OpenSheetMusicDisplay (OSMD)
- **压缩乐谱解压**：JSZip
- **音高识别与合成**：Pitchy + Web Audio API
- **图标与交互特效**：Lucide Vue Next + Canvas Confetti

---

## 🗺️ 后续规划 (Roadmap)
- [x] 支持 `.mxl` 压缩格式乐谱包的浏览器端自动解压与解析
- [ ] 接入真实五线谱图片 OMR（光学乐谱识别）引擎/接口，替代当前前端演示读谱模式

---

## 📄 开源说明
本项目开放源码，欢迎提交 Issue 和 Pull Request 一起完善体验。
