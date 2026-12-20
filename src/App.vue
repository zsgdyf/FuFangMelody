<script setup lang="ts">
import { ref, computed, watch, onUnmounted } from 'vue'
import confetti from 'canvas-confetti'
import { PRESET_SCORES, type ScoreNoteItem } from './utils/sampleScores'
import { parseSheetMusicFile } from './utils/omrImageParser'
import { usePitchDetector } from './composables/usePitchDetector'
import { useTheme } from './composables/useTheme'
import { isPitchMatch } from './utils/musicTheory'
import AppHeader from './components/AppHeader.vue'
import AppAlerts from './components/AppAlerts.vue'
import PracticeStatsGrid from './components/PracticeStatsGrid.vue'
import SheetMusicViewer from './components/SheetMusicViewer.vue'
import PitchTunerGauge from './components/PitchTunerGauge.vue'
import VirtualPianoKeyboard from './components/VirtualPianoKeyboard.vue'

/** 跟练模式判定通过的最大音分容差（cents） */
const PITCH_PASS_CENTS_TOLERANCE = 20
/** 音准命中保持稳定确认时长（ms） */
const MATCH_STABILITY_MS = 160
/** 命中后冷却保护期，防止长余音连续跳过同音（ms） */
const NOTE_COOLDOWN_MS = 380
/** 错音持续确认时长，防止瞬态泛音误断连击（ms） */
const WRONG_NOTE_STABILITY_MS = 320

// 0. 深浅色主题管理
const { theme, toggleTheme } = useTheme()

// 1. 乐谱及状态
const selectedScoreId = ref(PRESET_SCORES[0].id)
const activeScoreTitle = ref(PRESET_SCORES[0].title)
const activeMusicXml = ref(PRESET_SCORES[0].musicXml)
const activeNotesSequence = ref<ScoreNoteItem[]>(PRESET_SCORES[0].notesSequence)
const activeBpm = ref(PRESET_SCORES[0].bpm)
const activeKeyFifths = ref(PRESET_SCORES[0].keyFifths)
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
let notificationTimer: number | null = null

// 3. 麦克风与音频识别组合（传入当前调号，确保实时简谱与曲目调号一致）
const {
  isListening,
  isRequesting,
  volumeRms,
  noiseThreshold,
  currentPitch,
  errorMessage,
  statusHint,
  startListening,
  stopListening
} = usePitchDetector(activeKeyFifths)

const currentTargetNote = computed(() => {
  return activeNotesSequence.value[currentNoteIndex.value] || null
})

/** 自由评测模式下不锁定目标音，彻底解耦自由听音与跟练模式 */
const activeTargetNoteForMode = computed(() => {
  return mode.value === 'practice' ? currentTargetNote.value : null
})

/** 释放旧的本地图片 ObjectURL，避免反复上传导致内存泄漏 */
function revokePreviewImageUrl() {
  if (previewImageUrl.value) {
    URL.revokeObjectURL(previewImageUrl.value)
    previewImageUrl.value = undefined
  }
}

function selectPresetScore(id: string) {
  const preset = PRESET_SCORES.find(s => s.id === id)
  if (!preset) return

  revokePreviewImageUrl()
  selectedScoreId.value = preset.id
  activeScoreTitle.value = preset.title
  activeMusicXml.value = preset.musicXml
  activeNotesSequence.value = preset.notesSequence
  activeBpm.value = preset.bpm
  activeKeyFifths.value = preset.keyFifths
  resetProgress()
  sheetMusicKey.value++
}

/** 下拉选曲 change */
function onScoreSelectChange(event: Event) {
  const select = event.target as HTMLSelectElement
  selectPresetScore(select.value)
}

/** 子组件通知选中音符索引 */
function onSelectNote(idx: number) {
  if (idx < 0 || idx >= activeNotesSequence.value.length) return
  currentNoteIndex.value = idx
  if (isScoreCompleted.value && idx < activeNotesSequence.value.length - 1) {
    isScoreCompleted.value = false
  }
  clearPitchEvaluationTimers()
}

async function handleFileUpload(event: Event) {
  const input = event.target as HTMLInputElement
  if (!input.files || input.files.length === 0) return
  const file = input.files[0]

  try {
    const res = await parseSheetMusicFile(file)
    revokePreviewImageUrl()
    activeScoreTitle.value = res.title
    activeMusicXml.value = res.generatedXml
    activeNotesSequence.value = res.notesSequence
    activeBpm.value = res.bpm
    activeKeyFifths.value = res.keyFifths
    previewImageUrl.value = res.previewImageUrl
    selectedScoreId.value = 'custom'
    resetProgress()
    sheetMusicKey.value++

    showNotification(res.message)
  } catch (err: unknown) {
    const errorText = err instanceof Error ? err.message : '乐谱文件解析遇到错误'
    showNotification(`上传处理失败: ${errorText}`)
  } finally {
    // 重置 input 值，确保用户可以重复上传同名文件
    input.value = ''
  }
}

// 自动跟练通关判断、错音检测与防长音连消冷却机制
let matchStabilityTimer: number | null = null
let noteCooldownTimer: number | null = null
let wrongNoteTimer: number | null = null
let isNoteCooldown = false
let lastPenalizedWrongMidi: number | null = null

function clearPitchEvaluationTimers() {
  if (matchStabilityTimer !== null) {
    clearTimeout(matchStabilityTimer)
    matchStabilityTimer = null
  }
  if (wrongNoteTimer !== null) {
    clearTimeout(wrongNoteTimer)
    wrongNoteTimer = null
  }
  lastPenalizedWrongMidi = null
}

function resetProgress() {
  currentNoteIndex.value = 0
  comboCount.value = 0
  maxCombo.value = 0
  correctCount.value = 0
  totalAttemptCount.value = 0
  isScoreCompleted.value = false
  clearPitchEvaluationTimers()
  if (noteCooldownTimer !== null) {
    clearTimeout(noteCooldownTimer)
    noteCooldownTimer = null
  }
  isNoteCooldown = false
}

// 切换模式时清理挂起中的判定计时器
watch(mode, () => {
  clearPitchEvaluationTimers()
})

watch(currentPitch, (newPitch) => {
  if (!isListening.value || mode.value !== 'practice' || isScoreCompleted.value) {
    clearPitchEvaluationTimers()
    return
  }

  // 声音中断时取消未完成的稳定判定并重置错音去重记录
  if (!newPitch) {
    clearPitchEvaluationTimers()
    return
  }

  if (isNoteCooldown) return

  const target = currentTargetNote.value
  if (!target) return

  const isTargetMidiMatched = isPitchMatch(newPitch.midiNote, target.midi, true)
  const isWithinTolerance = Math.abs(newPitch.cents) <= PITCH_PASS_CENTS_TOLERANCE

  if (isTargetMidiMatched && isWithinTolerance) {
    // 命中目标且音准在容差范围内：取消错音计时，开始或维持稳定过关计时
    if (wrongNoteTimer !== null) {
      clearTimeout(wrongNoteTimer)
      wrongNoteTimer = null
    }
    lastPenalizedWrongMidi = null

    if (matchStabilityTimer === null) {
      const expectedIndex = currentNoteIndex.value
      const expectedMidi = target.midi
      matchStabilityTimer = window.setTimeout(() => {
        matchStabilityTimer = null
        // 二次确认：定时结束时仍处于有效监听、同目标音且音准仍达标
        const latestPitch = currentPitch.value
        if (
          !isListening.value ||
          mode.value !== 'practice' ||
          isScoreCompleted.value ||
          currentNoteIndex.value !== expectedIndex ||
          !latestPitch
        ) {
          return
        }
        if (
          isPitchMatch(latestPitch.midiNote, expectedMidi, true) &&
          Math.abs(latestPitch.cents) <= PITCH_PASS_CENTS_TOLERANCE
        ) {
          advanceToNextNote()
          // 判定成功后进入冷却保护期，防止长余音连续跳过后续同音
          isNoteCooldown = true
          if (noteCooldownTimer !== null) clearTimeout(noteCooldownTimer)
          noteCooldownTimer = window.setTimeout(() => {
            isNoteCooldown = false
            noteCooldownTimer = null
          }, NOTE_COOLDOWN_MS)
        }
      }, MATCH_STABILITY_MS)
    }
  } else {
    // 音高偏离或超出音分容差：取消正在进行的过关计时
    if (matchStabilityTimer !== null) {
      clearTimeout(matchStabilityTimer)
      matchStabilityTimer = null
    }

    // 明显弹错音（非目标 MIDI）且持续稳定超过阈值时打断连击并计入一次尝试
    if (!isTargetMidiMatched && lastPenalizedWrongMidi !== newPitch.midiNote) {
      const candidateWrongMidi = newPitch.midiNote
      if (wrongNoteTimer !== null) {
        clearTimeout(wrongNoteTimer)
      }
      wrongNoteTimer = window.setTimeout(() => {
        wrongNoteTimer = null
        const latestPitch = currentPitch.value
        const latestTarget = currentTargetNote.value
        if (
          !isListening.value ||
          mode.value !== 'practice' ||
          isScoreCompleted.value ||
          !latestPitch ||
          !latestTarget
        ) {
          return
        }
        if (
          latestPitch.midiNote === candidateWrongMidi &&
          !isPitchMatch(latestPitch.midiNote, latestTarget.midi, true)
        ) {
          comboCount.value = 0
          totalAttemptCount.value++
          lastPenalizedWrongMidi = candidateWrongMidi
        }
      }, WRONG_NOTE_STABILITY_MS)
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
    showNotification('太棒了！整部乐谱所有旋律已全部精准通过练习！')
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
  if (notificationTimer !== null) {
    clearTimeout(notificationTimer)
  }
  notificationTimer = window.setTimeout(() => {
    if (notificationMessage.value === msg) {
      notificationMessage.value = null
    }
    notificationTimer = null
  }, 4500)
}

function toggleMicrophone() {
  // 已开启监听或正在等待系统授权时，再次点击可停止监听或取消挂起的权限请求
  if (isListening.value || isRequesting.value) {
    stopListening()
  } else {
    startListening()
  }
}

onUnmounted(() => {
  clearPitchEvaluationTimers()
  if (noteCooldownTimer !== null) clearTimeout(noteCooldownTimer)
  if (notificationTimer !== null) clearTimeout(notificationTimer)
  revokePreviewImageUrl()
})
</script>

<template>
  <div style="min-height: 100vh; padding-bottom: 60px;">
    <!-- 顶部极感导航栏组件 -->
    <AppHeader
      v-model:mode="mode"
      :selected-score-id="selectedScoreId"
      :is-listening="isListening"
      :is-requesting-mic="isRequesting"
      :theme="theme"
      @select-score="onScoreSelectChange"
      @file-upload="handleFileUpload"
      @toggle-microphone="toggleMicrophone"
      @toggle-theme="toggleTheme"
    />

    <!-- 弹窗通知与错误提示组件 -->
    <AppAlerts
      :notification-message="notificationMessage"
      :hint-message="statusHint"
      :error-message="errorMessage"
      @close-notification="notificationMessage = null"
      @close-hint="statusHint = null"
      @close-error="errorMessage = null"
    />

    <!-- 主交互工作区：全自适应现代 Grid 布局 -->
    <main class="main-content">
      <!-- 统计指标四卡片组件 -->
      <PracticeStatsGrid
        :mode="mode"
        :combo-count="comboCount"
        :max-combo="maxCombo"
        :correct-count="correctCount"
        :total-attempt-count="totalAttemptCount"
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
        :bpm="activeBpm"
        :key-fifths="activeKeyFifths"
        :preview-image-url="previewImageUrl"
        @select-note="onSelectNote"
      />

      <!-- 2. 测音比对调音表盘 -->
      <PitchTunerGauge
        v-model:noise-threshold="noiseThreshold"
        :mode="mode"
        :current-pitch="currentPitch"
        :target-note="activeTargetNoteForMode"
        :is-listening="isListening"
        :volume-rms="volumeRms"
      />

      <!-- 3. 互动黑白虚拟钢琴键盘 -->
      <VirtualPianoKeyboard
        :target-note="activeTargetNoteForMode"
        :current-detected-midi="currentPitch?.midiNote || null"
        @play-key="handleVirtualKeyPlay"
      />
    </main>
  </div>
</template>
