<script setup lang="ts">
import { ref, onMounted, watch, nextTick } from 'vue'
import { OpenSheetMusicDisplay } from 'opensheetmusicdisplay'
import type { ScoreNoteItem } from '../utils/sampleScores'
import { midiToFreq } from '../utils/musicTheory'

const props = defineProps({
  musicXml: { type: String, required: true },
  scoreTitle: { type: String, required: true },
  notesSequence: { type: Array as () => ScoreNoteItem[], required: true },
  currentNoteIndex: { type: Number, required: true },
  previewImageUrl: { type: String as () => string | undefined, default: undefined },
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
let autoPlayInterval: number | null = null
// 渲染代数计数器，防止异步竞态导致旧谱面覆盖新谱面
let renderGeneration = 0

// Web Audio 高质感钢琴音色播放
function playNoteSound(midi: number) {
  try {
    const AudioCtxClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtxClass()
    const now = ctx.currentTime
    const freq = midiToFreq(midi)

    const osc1 = ctx.createOscillator()
    const osc2 = ctx.createOscillator()
    const gain = ctx.createGain()

    osc1.type = 'triangle'
    osc1.frequency.setValueAtTime(freq, now)

    osc2.type = 'sine'
    osc2.frequency.setValueAtTime(freq * 2, now)

    gain.gain.setValueAtTime(0.38, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2)

    osc1.connect(gain)
    osc2.connect(gain)
    gain.connect(ctx.destination)

    osc1.start(now)
    osc2.start(now)
    osc1.stop(now + 1.2)
    osc2.stop(now + 1.2)
  } catch (err) {
    console.warn('播放音符音频异常:', err)
  }
}

// 收集上一次高亮的 SVG 音符元素以便复原
let lastHighlightedSvgElement: SVGElement | null = null
let lastOriginalFill: string | null = null

// 移动并精准对齐高亮 OSMD 五线谱上的具体第 targetIndex 个真实可演奏音符
function moveOsmdCursor(targetIndex: number) {
  const osmd = osmdInstance
  if (!osmd) return
  try {
    // 1. 从 OSMD 内部 GraphicSheet 提取全部非休止符的实际主旋律图形音符
    const allPlayableNotes: unknown[] = []
    const graphicSheet = (osmd as unknown as { GraphicSheet?: { MeasureList?: unknown[][][] } }).GraphicSheet
    if (graphicSheet && graphicSheet.MeasureList) {
      graphicSheet.MeasureList.forEach((measures: unknown[][]) => {
        measures.forEach((measure: unknown[]) => {
          const staffEntries = (measure as { staffEntries?: unknown[] }).staffEntries || []
          staffEntries.forEach((se: unknown) => {
            const gves = (se as { graphicalVoiceEntries?: unknown[] }).graphicalVoiceEntries || []
            gves.forEach((gve: unknown) => {
              const notes = (gve as { notes?: unknown[] }).notes || []
              notes.forEach((note: unknown) => {
                const srcNote = (note as { sourceNote?: { isRest?: () => boolean } }).sourceNote
                if (srcNote && typeof srcNote.isRest === 'function' && !srcNote.isRest()) {
                  allPlayableNotes.push(note)
                }
              })
            })
          })
        })
      })
    }

    // 2. 复原前一个被着色的音符 SVG
    if (lastHighlightedSvgElement) {
      lastHighlightedSvgElement.style.fill = lastOriginalFill || ''
      lastHighlightedSvgElement.style.stroke = ''
      lastHighlightedSvgElement.style.filter = ''
      lastHighlightedSvgElement = null
    }

    if (targetIndex >= allPlayableNotes.length) return
    const targetGNote = allPlayableNotes[targetIndex] as { getSVGElement?: () => SVGElement; sourceNote?: unknown }

    // 3. 同步 OSMD 内置光标：reset 后光标已在第一条目上，
    //    逐项跳过休止符，与 allPlayableNotes 计数一致地对齐到 targetIndex
    if (osmd.cursor) {
      osmd.cursor.reset()
      osmd.cursor.update()

      const hasPlayable = (): boolean => {
        const gNotes: unknown[] = osmd.cursor!.GNotesUnderCursor()
        return gNotes.some(
          (gn: unknown) => (gn as { sourceNote?: { isRest?: () => boolean } }).sourceNote?.isRest?.() === false
        )
      }

      let playableCount = 0
      let alreadyAtTarget = false

      // 检查 reset 后的初始位置
      if (hasPlayable()) {
        if (playableCount === targetIndex) {
          alreadyAtTarget = true // 已在目标位置，无需移动
        } else {
          playableCount++ // 将当前位置的可演奏音符计入
        }
      }

      // 若未到达目标，继续前移
      while (!alreadyAtTarget && playableCount <= targetIndex && !osmd.cursor!.Iterator.EndReached) {
        osmd.cursor!.next()
        if (hasPlayable()) {
          if (playableCount === targetIndex) break
          playableCount++
        }
      }
      osmd.cursor.update()
    }

    // 4. 精准将目标音符 SVG 元素直接赋予耀目的绿色高亮
    if (targetGNote && typeof targetGNote.getSVGElement === 'function') {
      const svgEl = targetGNote.getSVGElement()
      if (svgEl) {
        lastHighlightedSvgElement = svgEl
        lastOriginalFill = svgEl.style.fill
        svgEl.style.fill = '#10b981'
        svgEl.style.stroke = '#059669'
        svgEl.style.strokeWidth = '1px'
        svgEl.style.filter = 'drop-shadow(0px 0px 4px rgba(16,185,129,0.85))'
      }
    }
  } catch (err) {
    console.warn('五线谱高亮对齐提示:', err)
  }
}

// 点击简谱与音名卡片后的响应函数
function handleNoteClick(idx: number, midi: number) {
  console.log('[SheetMusic] handleNoteClick idx:', idx, 'midi:', midi, 'currentNoteIndex prop:', props.currentNoteIndex)
  stopAutoPlay()
  playNoteSound(midi)
  emit('select-note', idx)
  moveOsmdCursor(idx)
  scrollToActiveStripItem(idx)
}

// 让选中的简谱项在横向容器内水平居中显现（避免原生 scrollIntoView 导致页面上下滚动）
function scrollToActiveStripItem(idx: number) {
  if (!stripContainerRef.value) return
  const el = stripContainerRef.value.querySelector(`[data-idx="${idx}"]`) as HTMLElement
  if (el) {
    const container = stripContainerRef.value
    const elRect = el.getBoundingClientRect()
    const containerRect = container.getBoundingClientRect()
    const targetScrollLeft = container.scrollLeft + (elRect.left - containerRect.left) - (container.clientWidth / 2) + (el.clientWidth / 2)
    container.scrollTo({
      left: targetScrollLeft,
      behavior: 'smooth'
    })
  }
}

// 自动连续播放乐曲旋律示范
function toggleAutoPlay() {
  if (isAutoPlaying.value) {
    stopAutoPlay()
  } else {
    isAutoPlaying.value = true
    let step = props.currentNoteIndex
    autoPlayInterval = window.setInterval(() => {
      if (step >= props.notesSequence.length) {
        stopAutoPlay()
        return
      }
      const note = props.notesSequence[step]
      if (note) {
        playNoteSound(note.midi)
        emit('select-note', step)
      }
      step++
    }, 480)
  }
}

function stopAutoPlay() {
  isAutoPlaying.value = false
  if (autoPlayInterval) {
    clearInterval(autoPlayInterval)
    autoPlayInterval = null
  }
}

async function renderScore() {
  if (!osmdContainerRef.value || !props.musicXml) return
  console.log('[SheetMusic] renderScore called, title:', props.scoreTitle, 'generation:', renderGeneration + 1)
  isRendering.value = true
  const currentGen = ++renderGeneration

  try {
    // 彻底清除上一次曲目的 SVG 缓存与容器内容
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
    // 如果加载期间触发了新的渲染，放弃本次以避免旧谱面覆盖新谱面
    if (currentGen !== renderGeneration) return

    osmdInstance.zoom = zoomLevel.value
    osmdInstance.render()
    osmdInstance.cursor.show()
    moveOsmdCursor(props.currentNoteIndex)
    setTimeout(() => {
      // 延迟重试仅在本次渲染仍未过期时执行
      if (currentGen === renderGeneration) {
        moveOsmdCursor(props.currentNoteIndex)
      }
    }, 50)
  } catch (err) {
    console.warn('OSMD 渲染异常，启用自适应模式:', err)
  } finally {
    if (currentGen === renderGeneration) {
      isRendering.value = false
    }
  }
}

function zoomIn() {
  zoomLevel.value = Math.min(2.0, zoomLevel.value + 0.15)
  if (osmdInstance) {
    osmdInstance.zoom = zoomLevel.value
    osmdInstance.render()
    moveOsmdCursor(props.currentNoteIndex)
  }
}

function zoomOut() {
  zoomLevel.value = Math.max(0.6, zoomLevel.value - 0.15)
  if (osmdInstance) {
    osmdInstance.zoom = zoomLevel.value
    osmdInstance.render()
    moveOsmdCursor(props.currentNoteIndex)
  }
}

// 监听当前选定音符下标更新（例如麦克风听音通关或外部切换时自动对准）
watch(() => props.currentNoteIndex, (newIdx) => {
  console.log('[SheetMusic] watch currentNoteIndex fired, newIdx:', newIdx)
  moveOsmdCursor(newIdx)
  scrollToActiveStripItem(newIdx)
})

watch(() => props.musicXml, async () => {
  stopAutoPlay()
  lastHighlightedSvgElement = null
  await nextTick()
  renderScore()
}, { immediate: false })

onMounted(() => {
  console.log('[SheetMusic] onMounted, title:', props.scoreTitle, 'musicXml length:', props.musicXml.length)
  renderScore()
})
</script>

<template>
  <div class="glass-panel">
    <!-- 头部栏 (自适应桌面与移动端) -->
    <div class="panel-header">
      <div class="panel-title-area">
        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
          <span class="badge badge-cyan">智能读谱·OMR识别</span>
          <h2>{{ scoreTitle }}</h2>
        </div>
        <p>五线谱已自动标注音高与简谱。点击下方任意音符卡片即可立即**发音试听**并将五线谱绿色光标同步定位。</p>
      </div>

      <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
        <!-- 一键连播示范或单音试听 -->
        <button
          @click="toggleAutoPlay"
          class="btn-primary"
          style="padding: 8px 14px; font-size: 0.82rem;"
        >
          <span>{{ isAutoPlaying ? '⏹ 停止连播' : '▶ 示范连弹全曲' }}</span>
        </button>

        <button
          v-if="notesSequence[currentNoteIndex]"
          @click="playNoteSound(notesSequence[currentNoteIndex].midi)"
          class="btn-secondary"
          style="padding: 8px 14px; font-size: 0.82rem;"
          title="点击发声当前音"
        >
          <span>🔊 试听 {{ notesSequence[currentNoteIndex].noteName }}</span>
        </button>

        <button
          v-if="previewImageUrl"
          @click="showOriginalImage = !showOriginalImage"
          class="btn-secondary"
        >
          {{ showOriginalImage ? '返回查看五线谱矢量' : '查看上传拍谱原图' }}
        </button>

        <div style="display: flex; align-items: center; background: rgba(15, 23, 42, 0.85); border: 1px solid var(--border-color); border-radius: 12px; padding: 4px 8px; gap: 8px;">
          <button
            @click="zoomOut"
            style="background: transparent; border: none; color: #cbd5e1; cursor: pointer; font-size: 1.1rem; padding: 0 6px;"
            title="缩小谱面"
          >
            -
          </button>
          <span class="font-mono" style="font-size: 0.8rem; color: #38bdf8;">{{ Math.round(zoomLevel * 100) }}%</span>
          <button
            @click="zoomIn"
            style="background: transparent; border: none; color: #cbd5e1; cursor: pointer; font-size: 1.1rem; padding: 0 6px;"
            title="放大谱面"
          >
            +
          </button>
        </div>
      </div>
    </div>

    <!-- 原始图片展示区域 -->
    <div
      v-if="showOriginalImage && previewImageUrl"
      style="margin: 16px 0; border-radius: 14px; overflow: hidden; border: 1px solid rgba(6,182,212,0.4); text-align: center; background: rgba(0,0,0,0.5); padding: 12px;"
    >
      <img :src="previewImageUrl" alt="上传的谱面原图" style="max-height: 320px; max-width: 100%; object-fit: contain;" />
    </div>

    <!-- 渲染中加载提示 -->
    <div v-if="isRendering && !showOriginalImage" style="text-align: center; padding: 40px 0; color: #94a3b8; font-size: 0.9rem;">
      正在排版渲染五线谱与音高位置...
    </div>

    <!-- OSMD 五线谱高精渲染区（纯由第三方库操作 DOM，内部不放任何 Vue 虚拟 DOM 子元素） -->
    <div
      v-show="!showOriginalImage"
      ref="osmdContainerRef"
      class="osmd-container"
    ></div>

    <!-- 简谱与科学音高对照横幅流水线（可点击立即试听该音） -->
    <div class="jianpu-strip-wrapper">
      <div class="jianpu-strip-header">
        <span>
          五线谱音高与简谱实时对照轴 (第 {{ currentNoteIndex + 1 }} / {{ notesSequence.length }} 音) · <strong style="color: #67e8f9;">点击卡片可即时试听与定位</strong>
        </span>
        <span style="color: #38bdf8;">
          当前目标: <strong style="color: #fff; font-size: 1rem;">{{ notesSequence[currentNoteIndex]?.noteName }}</strong>
          (简谱 <strong style="color: #fde047; font-size: 1.1rem;">{{ notesSequence[currentNoteIndex]?.jianpu }}</strong>)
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
          <div class="idx font-mono">#{{ idx + 1 }}</div>
          <div class="jp">{{ item.jianpu }}</div>
          <div class="note-name font-mono">{{ item.noteName }}</div>
        </div>
      </div>
    </div>
  </div>
</template>
