<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import confetti from 'canvas-confetti'
import { PRESET_SCORES, type ScoreNoteItem } from './utils/sampleScores'
import { parseSheetMusicFile } from './utils/omrImageParser'
import { usePitchDetector } from './composables/usePitchDetector'
import { isPitchMatch } from './utils/musicTheory'
import AppHeader from './components/AppHeader.vue'
import AppAlerts from './components/AppAlerts.vue'
import PracticeStatsGrid from './components/PracticeStatsGrid.vue'
import SheetMusicViewer from './components/SheetMusicViewer.vue'
import PitchTunerGauge from './components/PitchTunerGauge.vue'
import VirtualPianoKeyboard from './components/VirtualPianoKeyboard.vue'

// 1. 乐谱及状态
const selectedScoreId = ref(PRESET_SCORES[0].id)
const activeScoreTitle = ref(PRESET_SCORES[0].title)
const activeMusicXml = ref(PRESET_SCORES[0].musicXml)
const activeNotesSequence = ref<ScoreNoteItem[]>(PRESET_SCORES[0].notesSequence)
const previewImageUrl = ref<string | undefined>(undefined)
/** 强制组件重建的 key 计数器，每次切换曲目时递增，使 Vue 销毁旧组件并创建全新实例 */
const sheetMusicKey = ref(0)

const currentNoteIndex = ref(0)
const mode = ref<'practice' | 'free'>('practice')

// 2. 统计状态
const comboCount = ref(0)
const maxCombo = ref(0)
const correctCount = ref(0)
const totalAttemptCount = ref(0)
const isScoreCompleted = ref(false)
const notificationMessage = ref<string | null>(null)

// 3. 麦克风与音频识别组合
const {
  isListening,
  volumeRms,
  currentPitch,
  errorMessage,
  startListening,
  stopListening
} = usePitchDetector()

const currentTargetNote = computed(() => {
  return activeNotesSequence.value[currentNoteIndex.value] || null
})

function selectPresetScore(id: string) {
  console.log('[App] selectPresetScore called with id:', id)
  const preset = PRESET_SCORES.find(s => s.id === id)
  if (!preset) {
    console.log('[App] No preset found for id:', id)
    return
  }
  console.log('[App] Found preset:', preset.title, 'switching...')
  // 直接更新数据并递增 key，强制 Vue 销毁旧组件并创建全新实例
  selectedScoreId.value = preset.id
  activeScoreTitle.value = preset.title
  activeMusicXml.value = preset.musicXml
  activeNotesSequence.value = preset.notesSequence
  previewImageUrl.value = undefined
  resetProgress()
  sheetMusicKey.value++
}

/** 下拉选曲 change——手工读取 DOM 值后调用 selectPresetScore */
function onScoreSelectChange(event: Event) {
  const select = event.target as HTMLSelectElement
  console.log('[App] onScoreSelectChange, DOM value:', select.value)
  selectPresetScore(select.value)
}

/** 子组件通知选中音符索引 */
function onSelectNote(idx: number) {
  console.log('[App] onSelectNote called with idx:', idx)
  currentNoteIndex.value = idx
}

async function handleFileUpload(event: Event) {
  const input = event.target as HTMLInputElement
  if (!input.files || input.files.length === 0) return
  const file = input.files[0]

  try {
    const res = await parseSheetMusicFile(file)
    activeScoreTitle.value = res.title
    activeMusicXml.value = res.generatedXml
    activeNotesSequence.value = res.notesSequence
    previewImageUrl.value = res.previewImageUrl
    selectedScoreId.value = 'custom'
    resetProgress()
    sheetMusicKey.value++

    showNotification(res.message)
  } catch (err: unknown) {
    const errorText = err instanceof Error ? err.message : '乐谱文件解析遇到错误'
    showNotification(`上传处理失败: ${errorText}`)
  }
}

function resetProgress() {
  currentNoteIndex.value = 0
  comboCount.value = 0
  maxCombo.value = 0
  correctCount.value = 0
  totalAttemptCount.value = 0
  isScoreCompleted.value = false
  if (debounceTimer) {
    clearTimeout(debounceTimer)
    debounceTimer = null
  }
  if (noteCooldownTimer) {
    clearTimeout(noteCooldownTimer)
    noteCooldownTimer = null
  }
  isNoteCooldown = false
}

// 自动跟练通关判断与防长音连消冷却机制
let debounceTimer: number | null = null
let noteCooldownTimer: number | null = null
let isNoteCooldown = false

watch(currentPitch, (newPitch) => {
  if (!newPitch || !isListening.value) return
  if (mode.value !== 'practice' || isScoreCompleted.value) return
  if (isNoteCooldown) return

  const target = currentTargetNote.value
  if (!target) return

  if (isPitchMatch(newPitch.midiNote, target.midi, true)) {
    if (!debounceTimer) {
      debounceTimer = window.setTimeout(() => {
        advanceToNextNote()
        debounceTimer = null
        // 判定成功后进入 380ms 冷却保护期，防止单个音符的长余音连续跳过后续同音音符
        isNoteCooldown = true
        if (noteCooldownTimer) clearTimeout(noteCooldownTimer)
        noteCooldownTimer = window.setTimeout(() => {
          isNoteCooldown = false
          noteCooldownTimer = null
        }, 380)
      }, 160)
    }
  }
})

function advanceToNextNote() {
  comboCount.value++
  correctCount.value++
  totalAttemptCount.value++
  if (comboCount.value > maxCombo.value) {
    maxCombo.value = comboCount.value
  }

  if (currentNoteIndex.value < activeNotesSequence.value.length - 1) {
    currentNoteIndex.value++
  } else {
    isScoreCompleted.value = true
    confetti({
      particleCount: 130,
      spread: 75,
      origin: { y: 0.6 }
    })
    showNotification('太震撼了！整部乐谱所有旋律已全部精准通过练习！')
  }
}

function handleVirtualKeyPlay(midi: number) {
  if (mode.value === 'practice' && !isScoreCompleted.value) {
    const target = currentTargetNote.value
    if (target && isPitchMatch(midi, target.midi, true)) {
      advanceToNextNote()
    } else {
      comboCount.value = 0
      totalAttemptCount.value++
    }
  }
}

function showNotification(msg: string) {
  notificationMessage.value = msg
  setTimeout(() => {
    if (notificationMessage.value === msg) {
      notificationMessage.value = null
    }
  }, 4200)
}

function toggleMicrophone() {
  if (isListening.value) {
    stopListening()
  } else {
    startListening()
  }
}
</script>

<template>
  <div style="min-height: 100vh; padding-bottom: 60px;">
    <!-- 顶部极感导航栏组件 -->
    <AppHeader
      v-model:mode="mode"
      :selected-score-id="selectedScoreId"
      :is-listening="isListening"
      @select-score="onScoreSelectChange"
      @file-upload="handleFileUpload"
      @toggle-microphone="toggleMicrophone"
    />

    <!-- 弹窗通知与错误提示组件 -->
    <AppAlerts
      :notification-message="notificationMessage"
      :error-message="errorMessage"
      @close-notification="notificationMessage = null"
      @close-error="errorMessage = null"
    />

    <!-- 主交互工作区：全自适应现代 Grid 布局 -->
    <main class="main-content">
      <!-- 统计指标四卡片组件 -->
      <PracticeStatsGrid
        :mode="mode"
        :combo-count="comboCount"
        :max-combo="maxCombo"
        :current-note-index="currentNoteIndex"
        :total-notes="activeNotesSequence.length"
        :is-score-completed="isScoreCompleted"
        @reset-progress="resetProgress"
      />

      <!-- 1. 五线谱与横向简谱流水轴 -->
      <SheetMusicViewer
        :key="sheetMusicKey"
        :music-xml="activeMusicXml"
        :score-title="activeScoreTitle"
        :notes-sequence="activeNotesSequence"
        :current-note-index="currentNoteIndex"
        :preview-image-url="previewImageUrl"
        @select-note="onSelectNote"
      />

      <!-- 2. 测音比对调音表盘 -->
      <PitchTunerGauge
        :current-pitch="currentPitch"
        :target-note="currentTargetNote"
        :is-listening="isListening"
        :volume-rms="volumeRms"
      />

      <!-- 3. 互动黑白虚拟钢琴键盘 -->
      <VirtualPianoKeyboard
        :target-note="currentTargetNote"
        :current-detected-midi="currentPitch?.midiNote || null"
        @play-key="handleVirtualKeyPlay"
      />
    </main>
  </div>
</template>
