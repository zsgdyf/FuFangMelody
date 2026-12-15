<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import { OpenSheetMusicDisplay } from 'opensheetmusicdisplay'
import { Play, Square, Volume2, Image as ImageIcon, FileMusic, ZoomIn, ZoomOut } from 'lucide-vue-next'
import type { ScoreNoteItem } from '../utils/sampleScores'
import { playPianoNote } from '../utils/audioPlayer'
import { fifthsToKeyLabel } from '../utils/musicTheory'

const props = withDefaults(defineProps<{
  musicXml: string
  scoreTitle: string
  notesSequence: ScoreNoteItem[]
  currentNoteIndex: number
  bpm?: number
  keyFifths?: number
  previewImageUrl?: string
}>(), {
  bpm: 108,
  keyFifths: 0,
  previewImageUrl: undefined,
})

const emit = defineEmits<{
  (e: 'select-note', index: number): void
}>()

const osmdContainerRef = ref<HTMLDivElement | null>(null)
const stripContainerRef = ref<HTMLDivElement | null>(null)
let osmdInstance: OpenSheetMusicDisplay | null = null
const zoomLevel = ref(1.0)
const isRendering = ref(false)
const showOriginalImage = ref(false)
const isAutoPlaying = ref(false)
const playbackSpeed = ref<number>(1.0)
let autoPlayTimer: number | null = null
// 渲染代数计数器，防止异步竞态导致旧谱面覆盖新谱面
let renderGeneration = 0

// 按可演奏时间步缓存的 SVG 音符元素列表，实现光标高亮与五线谱点击反向联动
let stepSvgElements: SVGElement[][] = []
// 上一次高亮的 SVG 元素与原始 fill 记录，方便完整复原
let lastHighlightedEntries: Array<{ el: SVGElement; originalFill: string }> = []

const keySignatureLabel = computed(() => fifthsToKeyLabel(props.keyFifths))
const effectiveBpm = computed(() => Math.round(props.bpm * playbackSpeed.value))

interface OsmdGraphicalNoteLike {
  sourceNote?: {
    isRest?: () => boolean
  }
  getSVGElement?: () => SVGElement | null
}

/** 播放单个钢琴音符 */
function playNoteSound(midi: number, durationSec = 1.1) {
  playPianoNote(midi, durationSec)
}

/** 复原上一次高亮的五线谱 SVG 音符 */
function clearHighlightedNotes() {
  for (const entry of lastHighlightedEntries) {
    entry.el.style.fill = entry.originalFill
    entry.el.style.stroke = ''
    entry.el.style.strokeWidth = ''
    entry.el.style.filter = ''
  }
  lastHighlightedEntries = []
}

/** 获取当前 OSMD 光标下所有非休止符图形音符 */
function getPlayableGNotesUnderCursor(osmd: OpenSheetMusicDisplay): OsmdGraphicalNoteLike[] {
  if (!osmd.cursor) return []
  const rawNotes = osmd.cursor.GNotesUnderCursor() as unknown as OsmdGraphicalNoteLike[]
  return rawNotes.filter((gn) => gn.sourceNote?.isRest?.() === false)
}

/**
 * 扫描 OSMD 光标所有可演奏时间步，缓存每一步的 SVG 音符并绑定点击事件
 * 从而实现“点击五线谱音符 -> 反向同步下方简谱轴与发声”的真正双向联动
 */
function buildStepIndexAndBindClick() {
  stepSvgElements = []
  const osmd = osmdInstance
  if (!osmd || !osmd.cursor) return

  try {
    osmd.cursor.reset()
    osmd.cursor.update()

    let safetyGuard = 0
    const MAX_STEPS = 4000

    while (!osmd.cursor.Iterator.EndReached && safetyGuard < MAX_STEPS) {
      safetyGuard++
      const playableNotes = getPlayableGNotesUnderCursor(osmd)
      if (playableNotes.length > 0) {
        const stepIdx = stepSvgElements.length
        const svgList: SVGElement[] = []

        for (const gn of playableNotes) {
          const svgEl = typeof gn.getSVGElement === 'function' ? gn.getSVGElement() : null
          if (svgEl) {
            svgList.push(svgEl)
            svgEl.style.cursor = 'pointer'
            svgEl.dataset.scoreStepIdx = String(stepIdx)
            svgEl.onclick = (evt: MouseEvent) => {
              evt.stopPropagation()
              const targetItem = props.notesSequence[stepIdx]
              if (targetItem) {
                handleNoteClick(stepIdx, targetItem.midi)
              }
            }
          }
        }

        stepSvgElements.push(svgList)
      }
      osmd.cursor.next()
    }
  } catch (err) {
    console.warn('构建五线谱音符反向点击映射提示:', err)
  }
}

/**
 * 将 OSMD 光标与绿色高亮精准对齐至第 targetIndex 个可演奏时间步
 */
function moveOsmdCursor(targetIndex: number) {
  const osmd = osmdInstance
  if (!osmd || !osmd.cursor) return

  try {
    clearHighlightedNotes()

    osmd.cursor.reset()
    osmd.cursor.update()

    let playableCount = 0
    let safetyGuard = 0
    const MAX_STEPS = 4000

    while (!osmd.cursor.Iterator.EndReached && safetyGuard < MAX_STEPS) {
      safetyGuard++
      const playableNotes = getPlayableGNotesUnderCursor(osmd)
      if (playableNotes.length > 0) {
        if (playableCount === targetIndex) {
          break
        }
        playableCount++
      }
      osmd.cursor.next()
    }
    osmd.cursor.update()

    // 优先使用缓存的步进 SVG 列表，兜底从当前光标实时提取
    let targetSvgs = stepSvgElements[targetIndex]
    if (!targetSvgs || targetSvgs.length === 0) {
      const currentNotes = getPlayableGNotesUnderCursor(osmd)
      targetSvgs = currentNotes
        .map((gn) => (typeof gn.getSVGElement === 'function' ? gn.getSVGElement() : null))
        .filter((el): el is SVGElement => Boolean(el))
    }

    for (const svgEl of targetSvgs) {
      lastHighlightedEntries.push({
        el: svgEl,
        originalFill: svgEl.style.fill || ''
      })
      svgEl.style.fill = '#10b981'
      svgEl.style.stroke = '#059669'
      svgEl.style.strokeWidth = '1px'
      svgEl.style.filter = 'drop-shadow(0px 0px 4px rgba(16,185,129,0.85))'
    }
  } catch (err) {
    console.warn('五线谱高亮对齐提示:', err)
  }
}

/** 点击简谱卡片或五线谱音符后的统一联动处理 */
function handleNoteClick(idx: number, midi: number) {
  stopAutoPlay()
  playNoteSound(midi)
  emit('select-note', idx)
  moveOsmdCursor(idx)
  scrollToActiveStripItem(idx)
}

/** 让选中的简谱项在横向容器内水平居中显现（避免原生 scrollIntoView 引发页面上下跳动） */
function scrollToActiveStripItem(idx: number) {
  if (!stripContainerRef.value) return
  const el = stripContainerRef.value.querySelector(`[data-idx="${idx}"]`) as HTMLElement | null
  if (el) {
    const container = stripContainerRef.value
    const elRect = el.getBoundingClientRect()
    const containerRect = container.getBoundingClientRect()
    const targetScrollLeft =
      container.scrollLeft + (elRect.left - containerRect.left) - container.clientWidth / 2 + el.clientWidth / 2
    container.scrollTo({
      left: targetScrollLeft,
      behavior: 'smooth'
    })
  }
}

/** 按乐谱真实拍数 (beats) 与 BPM 递归调度示范连播 */
function scheduleAutoPlayStep(stepIndex: number) {
  if (!isAutoPlaying.value) return
  if (stepIndex >= props.notesSequence.length) {
    stopAutoPlay()
    return
  }

  const note = props.notesSequence[stepIndex]
  if (!note) {
    stopAutoPlay()
    return
  }

  const beats = note.beats > 0 ? note.beats : 1
  const beatDurationMs = 60000 / Math.max(30, effectiveBpm.value)
  const stepDelayMs = Math.max(140, Math.round(beats * beatDurationMs))

  playNoteSound(note.midi, Math.max(0.32, (stepDelayMs / 1000) * 1.15))
  emit('select-note', stepIndex)
  moveOsmdCursor(stepIndex)
  scrollToActiveStripItem(stepIndex)

  autoPlayTimer = window.setTimeout(() => {
    scheduleAutoPlayStep(stepIndex + 1)
  }, stepDelayMs)
}

/** 切换全曲节奏示范连播 */
function toggleAutoPlay() {
  if (isAutoPlaying.value) {
    stopAutoPlay()
    return
  }

  if (props.notesSequence.length === 0) return

  // 若已停在最后一个音符，再次点击连播自动从头开始
  const startStep = props.currentNoteIndex >= props.notesSequence.length - 1 ? 0 : props.currentNoteIndex
  isAutoPlaying.value = true
  scheduleAutoPlayStep(startStep)
}

function stopAutoPlay() {
  isAutoPlaying.value = false
  if (autoPlayTimer !== null) {
    clearTimeout(autoPlayTimer)
    autoPlayTimer = null
  }
}

function cyclePlaybackSpeed() {
  const speeds = [0.75, 1.0, 1.25]
  const currentIdx = speeds.indexOf(playbackSpeed.value)
  playbackSpeed.value = speeds[(currentIdx + 1) % speeds.length]
}

async function renderScore() {
  if (!osmdContainerRef.value || !props.musicXml) return
  isRendering.value = true
  const currentGen = ++renderGeneration

  try {
    clearHighlightedNotes()
    stepSvgElements = []
    osmdContainerRef.value.innerHTML = ''
    osmdInstance = new OpenSheetMusicDisplay(osmdContainerRef.value, {
      autoResize: true,
      backend: 'svg',
      drawTitle: false,
      drawCredits: false,
      followCursor: false,
      pageFormat: 'Endless'
    })

    await osmdInstance.load(props.musicXml)
    if (currentGen !== renderGeneration) return

    osmdInstance.zoom = zoomLevel.value
    osmdInstance.render()
    osmdInstance.cursor.show()
    buildStepIndexAndBindClick()
    moveOsmdCursor(props.currentNoteIndex)

    // OSMD 字体/布局异步就绪后微调一次光标位置
    setTimeout(() => {
      if (currentGen === renderGeneration) {
        moveOsmdCursor(props.currentNoteIndex)
      }
    }, 60)
  } catch (err) {
    console.warn('OSMD 渲染异常，启用自适应模式:', err)
  } finally {
    if (currentGen === renderGeneration) {
      isRendering.value = false
    }
  }
}

function rerenderWithZoom() {
  if (!osmdInstance) return
  clearHighlightedNotes()
  osmdInstance.zoom = zoomLevel.value
  osmdInstance.render()
  buildStepIndexAndBindClick()
  moveOsmdCursor(props.currentNoteIndex)
}

function zoomIn() {
  zoomLevel.value = Math.min(2.0, Number((zoomLevel.value + 0.15).toFixed(2)))
  rerenderWithZoom()
}

function zoomOut() {
  zoomLevel.value = Math.max(0.6, Number((zoomLevel.value - 0.15).toFixed(2)))
  rerenderWithZoom()
}

// 监听外部更新当前音符索引（例如麦克风跟练通过、重置进度或虚拟键盘弹奏）
watch(() => props.currentNoteIndex, (newIdx) => {
  moveOsmdCursor(newIdx)
  scrollToActiveStripItem(newIdx)
})

watch(() => props.musicXml, async () => {
  stopAutoPlay()
  clearHighlightedNotes()
  await nextTick()
  renderScore()
})

onMounted(() => {
  renderScore()
})

onUnmounted(() => {
  stopAutoPlay()
  clearHighlightedNotes()
  stepSvgElements = []
})
</script>

<template>
  <div class="glass-panel">
    <!-- 头部栏 (自适应桌面与移动端) -->
    <div class="panel-header">
      <div class="panel-title-area">
        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
          <span class="badge badge-cyan">智能读谱 · {{ keySignatureLabel }}</span>
          <span class="badge badge-purple">{{ effectiveBpm }} BPM</span>
          <h2>{{ scoreTitle }}</h2>
        </div>
        <p>
          五线谱已自动标注音高与简谱。点击下方音符卡片或直接点击五线谱音符即可立即<strong>发音试听</strong>并双向同步定位。
        </p>
      </div>

      <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
        <!-- 一键连播示范 -->
        <button
          @click="toggleAutoPlay"
          class="btn-primary"
          style="padding: 8px 14px; font-size: 0.82rem;"
        >
          <Square v-if="isAutoPlaying" :size="14" />
          <Play v-else :size="14" />
          <span>{{ isAutoPlaying ? '停止连播' : '示范连弹全曲' }}</span>
        </button>

        <!-- 播放倍速切换 -->
        <button
          @click="cyclePlaybackSpeed"
          class="btn-secondary font-mono"
          style="padding: 8px 12px; font-size: 0.8rem;"
          title="切换示范连播速度 (0.75x / 1.0x / 1.25x)"
        >
          {{ playbackSpeed.toFixed(2).replace(/\.00$/, '') }}x
        </button>

        <!-- 单音试听 -->
        <button
          v-if="notesSequence[currentNoteIndex]"
          @click="playNoteSound(notesSequence[currentNoteIndex].midi)"
          class="btn-secondary"
          style="padding: 8px 14px; font-size: 0.82rem;"
          title="点击发声当前目标音"
        >
          <Volume2 :size="15" />
          <span>试听 {{ notesSequence[currentNoteIndex].noteName }}</span>
        </button>

        <!-- 查看拍谱原图切换 -->
        <button
          v-if="previewImageUrl"
          @click="showOriginalImage = !showOriginalImage"
          class="btn-secondary"
          style="padding: 8px 14px; font-size: 0.82rem;"
        >
          <FileMusic v-if="showOriginalImage" :size="15" />
          <ImageIcon v-else :size="15" />
          <span>{{ showOriginalImage ? '返回五线谱矢量' : '查看上传原图' }}</span>
        </button>

        <!-- 缩放控制 -->
        <div class="zoom-control">
          <button
            @click="zoomOut"
            class="icon-btn"
            title="缩小谱面"
            aria-label="缩小谱面"
          >
            <ZoomOut :size="15" />
          </button>
          <span class="font-mono" style="font-size: 0.8rem; color: var(--accent-sky); min-width: 38px; text-align: center;">
            {{ Math.round(zoomLevel * 100) }}%
          </span>
          <button
            @click="zoomIn"
            class="icon-btn"
            title="放大谱面"
            aria-label="放大谱面"
          >
            <ZoomIn :size="15" />
          </button>
        </div>
      </div>
    </div>

    <!-- 原始图片展示区域 -->
    <div
      v-if="showOriginalImage && previewImageUrl"
      style="margin: 16px 0; border-radius: 14px; overflow: hidden; border: 1px solid rgba(6,182,212,0.4); text-align: center; background: var(--surface-inset); padding: 12px;"
    >
      <img :src="previewImageUrl" alt="上传的谱面原图" style="max-height: 320px; max-width: 100%; object-fit: contain;" />
    </div>

    <!-- 渲染中加载提示 -->
    <div v-if="isRendering && !showOriginalImage" style="text-align: center; padding: 40px 0; color: var(--text-muted); font-size: 0.9rem;">
      正在排版渲染五线谱与音高位置...
    </div>

    <!-- OSMD 五线谱高精渲染区（纯由第三方库操作 DOM，内部不放任何 Vue 虚拟 DOM 子元素） -->
    <div
      v-show="!showOriginalImage"
      ref="osmdContainerRef"
      class="osmd-container"
    ></div>

    <!-- 简谱与科学音高对照横幅流水线（双向联动，可点击立即试听） -->
    <div class="jianpu-strip-wrapper">
      <div class="jianpu-strip-header">
        <span>
          五线谱音高与简谱实时对照轴 (第 {{ currentNoteIndex + 1 }} / {{ notesSequence.length }} 音) ·
          <strong style="color: var(--accent-cyan-text);">点击卡片或五线谱音符均可即时试听与双向定位</strong>
        </span>
        <span style="color: var(--accent-sky);">
          当前目标: <strong style="color: var(--text-primary); font-size: 1rem;">{{ notesSequence[currentNoteIndex]?.noteName }}</strong>
          (简谱 <strong style="color: var(--accent-gold-text); font-size: 1.1rem;">{{ notesSequence[currentNoteIndex]?.jianpu }}</strong>)
        </span>
      </div>

      <div ref="stripContainerRef" class="jianpu-strip">
        <div
          v-for="(item, idx) in notesSequence"
          :key="item.id"
          :data-idx="idx"
          @click="handleNoteClick(idx, item.midi)"
          class="jianpu-item"
          :class="{
            'active': idx === currentNoteIndex,
            'passed': idx < currentNoteIndex
          }"
        >
          <div class="idx font-mono">#{{ idx + 1 }} · {{ item.durationLabel }}</div>
          <div class="jp">{{ item.jianpu }}</div>
          <div class="note-name font-mono">{{ item.noteName }}</div>
        </div>
      </div>
    </div>
  </div>
</template>
