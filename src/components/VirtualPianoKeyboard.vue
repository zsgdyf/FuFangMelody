<script setup lang="ts">
import { ref, computed, watch, onMounted, onUnmounted } from 'vue'
import { ChevronLeft, ChevronRight, Keyboard } from 'lucide-vue-next'
import { midiToNoteName, midiToFreq, isPitchMatch } from '../utils/musicTheory'
import { playPianoNote } from '../utils/audioPlayer'
import type { ScoreNoteItem } from '../utils/sampleScores'

const props = defineProps<{
  targetNote: ScoreNoteItem | null
  currentDetectedMidi: number | null
}>()

const emit = defineEmits<{
  (e: 'play-key', midi: number): void
}>()

/** 标准 88 键钢琴边界：A0 (21) ~ C8 (108) */
const PIANO_MIN_MIDI = 21
const PIANO_MAX_MIDI = 108

/** 可视窗口起始八度 (1 -> C1~C4, ..., 3 -> C3~C6, 5 -> C5~C8; 0 为超低音区 A0~C4) */
const startOctave = ref(3)
const showKeyHints = ref(true)
const pressedMidis = ref<Set<number>>(new Set())

/** 电脑键盘快捷键到相对半音的映射（对应当前可视区中间八度起 17 键） */
const KEYBOARD_SEMITONE_MAP: Record<string, number> = {
  a: 0,
  w: 1,
  s: 2,
  e: 3,
  d: 4,
  f: 5,
  t: 6,
  g: 7,
  y: 8,
  h: 9,
  u: 10,
  j: 11,
  k: 12,
  o: 13,
  l: 14,
  p: 15,
  ';': 16,
}

const visibleRange = computed(() => {
  if (startOctave.value <= 0) {
    return { minMidi: PIANO_MIN_MIDI, maxMidi: 60 } // A0 ~ C4
  }
  const minMidi = Math.max(PIANO_MIN_MIDI, (startOctave.value + 1) * 12)
  const maxMidi = Math.min(PIANO_MAX_MIDI, minMidi + 36)
  return { minMidi, maxMidi }
})

const rangeLabel = computed(() => {
  return `${midiToNoteName(visibleRange.value.minMidi)} - ${midiToNoteName(visibleRange.value.maxMidi)}`
})

/** 电脑键盘快捷键绑定的基准 C 音（默认位于可视窗口的第二个八度，如 C3-C6 时为 C4） */
const shortcutBaseMidi = computed(() => {
  const baseOctave = startOctave.value <= 0 ? 2 : Math.min(6, startOctave.value + 1)
  return (baseOctave + 1) * 12
})

/** 反查每个 MIDI 对应的快捷键字母，用于琴键角标显示 */
const midiToShortcutLabel = computed(() => {
  const map = new Map<number, string>()
  for (const [keyChar, offset] of Object.entries(KEYBOARD_SEMITONE_MAP)) {
    map.set(shortcutBaseMidi.value + offset, keyChar.toUpperCase())
  }
  return map
})

// 当乐谱目标音超出当前显示音域时，自动平移可视窗口以确保目标琴键可见
watch(
  () => props.targetNote?.midi,
  (targetMidi) => {
    if (typeof targetMidi !== 'number') return
    if (targetMidi < visibleRange.value.minMidi || targetMidi > visibleRange.value.maxMidi) {
      if (targetMidi < 36) {
        startOctave.value = 0
      } else {
        const targetOctave = Math.floor(targetMidi / 12) - 1
        startOctave.value = Math.max(1, Math.min(5, targetOctave - 1))
      }
    }
  },
  { immediate: true }
)

// 生成当前显示区间的黑白键列表，并精确统计每个黑键左侧累计的白键数
const pianoKeys = computed(() => {
  const keys = []
  let whiteKeysAccumulated = 0
  const { minMidi, maxMidi } = visibleRange.value

  for (let midi = minMidi; midi <= maxMidi; midi++) {
    const noteName = midiToNoteName(midi)
    const isBlack = noteName.includes('#')

    if (!isBlack) {
      whiteKeysAccumulated++
      keys.push({
        midi,
        noteName,
        isBlack,
        whiteKeysBefore: whiteKeysAccumulated,
        shortcut: midiToShortcutLabel.value.get(midi) || '',
        freq: Math.round(midiToFreq(midi))
      })
    } else {
      keys.push({
        midi,
        noteName,
        isBlack,
        whiteKeysBefore: whiteKeysAccumulated,
        shortcut: midiToShortcutLabel.value.get(midi) || '',
        freq: Math.round(midiToFreq(midi))
      })
    }
  }
  return keys
})

// 为每个黑键精准设定居中于相邻两白键接缝的样式（自适应 CSS 变量）
function getBlackKeyStyle(whiteKeysBefore: number) {
  return {
    left: `calc(var(--white-key-width) * ${whiteKeysBefore} - (var(--black-key-width) / 2))`
  }
}

function shiftOctaveDown() {
  if (startOctave.value > 0) startOctave.value--
}

function shiftOctaveUp() {
  if (startOctave.value < 5) startOctave.value++
}

function setKeyPressed(midi: number, pressed: boolean) {
  const next = new Set(pressedMidis.value)
  if (pressed) next.add(midi)
  else next.delete(midi)
  pressedMidis.value = next
}

/** 统一使用 Pointer 事件触发按键，彻底避免移动端 touchstart + mousedown 双触发 */
function handlePointerDown(midi: number) {
  setKeyPressed(midi, true)
  emit('play-key', midi)
  playPianoNote(midi)
}

function handlePointerRelease(midi: number) {
  if (pressedMidis.value.has(midi)) {
    setKeyPressed(midi, false)
  }
}

/** 电脑键盘快捷键弹奏 */
function handleWindowKeyDown(event: KeyboardEvent) {
  if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return
  const target = event.target as HTMLElement | null
  if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return

  const keyChar = event.key.toLowerCase()
  const offset = KEYBOARD_SEMITONE_MAP[keyChar]
  if (offset === undefined) return

  const midi = shortcutBaseMidi.value + offset
  if (midi < PIANO_MIN_MIDI || midi > PIANO_MAX_MIDI) return

  setKeyPressed(midi, true)
  emit('play-key', midi)
  playPianoNote(midi)
}

function handleWindowKeyUp(event: KeyboardEvent) {
  const keyChar = event.key.toLowerCase()
  const offset = KEYBOARD_SEMITONE_MAP[keyChar]
  if (offset === undefined) return
  const midi = shortcutBaseMidi.value + offset
  setKeyPressed(midi, false)
}

onMounted(() => {
  window.addEventListener('keydown', handleWindowKeyDown)
  window.addEventListener('keyup', handleWindowKeyUp)
})

onUnmounted(() => {
  window.removeEventListener('keydown', handleWindowKeyDown)
  window.removeEventListener('keyup', handleWindowKeyUp)
})
</script>

<template>
  <div class="glass-panel">
    <!-- 顶栏标题、音域切区控制与图例 -->
    <div class="panel-header">
      <div class="panel-title-area">
        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
          <span class="badge badge-green">88键全音域切区</span>
          <h2>互动虚拟钢琴对标台 ({{ rangeLabel }})</h2>
        </div>
        <p>支持鼠标/触控弹奏与电脑键盘快捷弹奏（当前键位起始于 {{ midiToNoteName(shortcutBaseMidi) }}），超出当前音区时自动跟随乐谱。</p>
      </div>

      <div style="display: flex; align-items: center; gap: 12px; font-size: 0.8rem; flex-wrap: wrap;">
        <!-- 八度切区控制 -->
        <div class="octave-controls">
          <button
            @click="shiftOctaveDown"
            :disabled="startOctave <= 0"
            class="icon-btn"
            title="向低音区切换一个八度"
          >
            <ChevronLeft :size="15" />
            <span>低八度</span>
          </button>
          <span class="font-mono" style="color: var(--accent-sky); padding: 0 4px;">{{ rangeLabel }}</span>
          <button
            @click="shiftOctaveUp"
            :disabled="startOctave >= 5"
            class="icon-btn"
            title="向高音区切换一个八度"
          >
            <span>高八度</span>
            <ChevronRight :size="15" />
          </button>
        </div>

        <button
          @click="showKeyHints = !showKeyHints"
          class="btn-secondary"
          style="padding: 6px 10px; font-size: 0.76rem;"
          title="显示或隐藏电脑键盘键位提示"
        >
          <Keyboard :size="14" />
          <span>{{ showKeyHints ? '隐藏键位' : '显示键位' }}</span>
        </button>

        <div style="display: flex; align-items: center; gap: 12px;">
          <div style="display: flex; align-items: center; gap: 6px;">
            <span style="width: 10px; height: 10px; border-radius: 50%; background: #06b6d4; display: inline-block; box-shadow: 0 0 8px #06b6d4;"></span>
            <span style="color: var(--text-secondary);">目标键</span>
          </div>
          <div style="display: flex; align-items: center; gap: 6px;">
            <span style="width: 10px; height: 10px; border-radius: 50%; background: #10b981; display: inline-block; box-shadow: 0 0 8px #10b981;"></span>
            <span style="color: var(--text-secondary);">实测键</span>
          </div>
        </div>
      </div>
    </div>

    <!-- 琴键舞台渲染器 (使用水平轨道滚动布局，在手机/PC皆呈现整齐琴键) -->
    <div class="piano-keyboard-wrapper">
      <div class="piano-keys-track">
        <!-- 渲染白键排队 -->
        <template v-for="key in pianoKeys" :key="key.midi">
          <div
            v-if="!key.isBlack"
            @pointerdown.prevent="handlePointerDown(key.midi)"
            @pointerup="handlePointerRelease(key.midi)"
            @pointerleave="handlePointerRelease(key.midi)"
            @pointercancel="handlePointerRelease(key.midi)"
            class="white-key"
            :class="{
              'is-target': targetNote !== null && isPitchMatch(targetNote.midi, key.midi, true),
              'is-detected': currentDetectedMidi === key.midi,
              'is-pressed': pressedMidis.has(key.midi)
            }"
          >
            <!-- 目标键指示器小圆点 -->
            <div
              v-if="targetNote !== null && isPitchMatch(targetNote.midi, key.midi, true)"
              style="width: 11px; height: 11px; border-radius: 50%; background: #0891b2; margin-bottom: 5px; box-shadow: 0 0 8px #0891b2;"
            ></div>

            <!-- 实拍击中响应小点 -->
            <div
              v-if="currentDetectedMidi === key.midi"
              style="width: 11px; height: 11px; border-radius: 50%; background: #10b981; margin-bottom: 5px; box-shadow: 0 0 10px #10b981;"
            ></div>

            <span v-if="showKeyHints && key.shortcut" class="key-shortcut-hint font-mono">
              {{ key.shortcut }}
            </span>
            <span class="white-key-label font-mono">{{ key.noteName }}</span>
          </div>
        </template>

        <!-- 黑键漂浮层绝对坐标层叠显示 -->
        <div class="black-keys-layer">
          <template v-for="key in pianoKeys" :key="key.midi">
            <div
              v-if="key.isBlack"
              @pointerdown.stop.prevent="handlePointerDown(key.midi)"
              @pointerup.stop="handlePointerRelease(key.midi)"
              @pointerleave.stop="handlePointerRelease(key.midi)"
              @pointercancel.stop="handlePointerRelease(key.midi)"
              class="black-key"
              :class="{
                'is-target': targetNote !== null && isPitchMatch(targetNote.midi, key.midi, true),
                'is-detected': currentDetectedMidi === key.midi,
                'is-pressed': pressedMidis.has(key.midi)
              }"
              :style="getBlackKeyStyle(key.whiteKeysBefore)"
            >
              <span v-if="showKeyHints && key.shortcut" class="key-shortcut-hint black font-mono">
                {{ key.shortcut }}
              </span>
              <span class="black-key-label font-mono">{{ key.noteName }}</span>
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>
