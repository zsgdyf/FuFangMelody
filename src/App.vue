<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import confetti from 'canvas-confetti'
import { PRESET_SCORES, type ScoreNoteItem } from './utils/sampleScores'
import { parseSheetMusicFile } from './utils/omrImageParser'
import { usePitchDetector } from './composables/usePitchDetector'
import { isPitchMatch } from './utils/musicTheory'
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
}

// 自动跟练通关判断
let debounceTimer: number | null = null
watch(currentPitch, (newPitch) => {
  if (!newPitch || !isListening.value) return
  if (mode.value !== 'practice' || isScoreCompleted.value) return

  const target = currentTargetNote.value
  if (!target) return

  if (isPitchMatch(newPitch.midiNote, target.midi, true)) {
    if (!debounceTimer) {
      debounceTimer = window.setTimeout(() => {
        advanceToNextNote()
        debounceTimer = null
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
    <!-- 顶部极感导航栏（支持移动端折叠响应式） -->
    <header class="app-header">
      <div class="header-inner">
        <div class="brand-section">
          <div class="brand-logo">♪</div>
          <div class="brand-titles">
            <h1><span class="gradient-text">PianoOMR</span> · 钢琴五线谱读谱 & 音准比对系统</h1>
            <p>五线谱图片读谱 · 简谱智能双向对准 · 麦克风音频跟练检测</p>
          </div>
        </div>

        <!-- 顶部操作栏 -->
        <div class="header-controls">
          <!-- 上传五线谱图片或 XML -->
          <label class="btn-secondary">
            <span>上传五线谱图片/XML</span>
            <input
              type="file"
              accept="image/*,.xml,.musicxml,.mxl"
              @change="handleFileUpload"
              style="display: none;"
            />
          </label>

          <!-- 名曲选择单 -->
          <select
            :value="selectedScoreId"
            @change="onScoreSelectChange"
            class="custom-select"
          >
            <option
              v-for="score in PRESET_SCORES"
              :key="score.id"
              :value="score.id"
            >
              {{ score.title }} ({{ score.difficulty }})
            </option>
            <option v-if="selectedScoreId === 'custom'" value="custom">
              来自用户上传的自选乐谱
            </option>
          </select>

          <!-- 练习模式切换 -->
          <div class="mode-switch">
            <button
              @click="mode = 'practice'"
              class="mode-btn"
              :class="{ 'active': mode === 'practice' }"
            >
              跟练通关
            </button>
            <button
              @click="mode = 'free'"
              class="mode-btn"
              :class="{ 'active': mode === 'free' }"
            >
              自由评测
            </button>
          </div>

          <!-- 麦克风按钮 -->
          <button
            @click="toggleMicrophone"
            class="btn-primary"
            :class="{ 'recording': isListening }"
          >
            <span
              style="width: 10px; height: 10px; border-radius: 50%; display: inline-block;"
              :style="{ backgroundColor: isListening ? '#fff' : '#cbd5e1' }"
            ></span>
            <span>{{ isListening ? '麦克风监测中... [关闭]' : '开启麦克风听音' }}</span>
          </button>
        </div>
      </div>
    </header>

    <!-- 弹窗通知 -->
    <div
      v-if="notificationMessage"
      style="max-width: 720px; margin: 16px auto; padding: 12px 20px; border-radius: 14px; background: rgba(6, 182, 212, 0.95); color: #fff; font-size: 0.9rem; font-weight: 600; display: flex; align-items: center; justify-content: space-between; box-shadow: 0 10px 30px rgba(6,182,212,0.4);"
    >
      <span>{{ notificationMessage }}</span>
      <button @click="notificationMessage = null" style="background: transparent; border: none; color: #fff; cursor: pointer; font-size: 1.2rem;">×</button>
    </div>

    <!-- 错误警告 -->
    <div
      v-if="errorMessage"
      style="max-width: 720px; margin: 16px auto; padding: 12px 20px; border-radius: 14px; background: rgba(239, 68, 68, 0.95); color: #fff; font-size: 0.9rem; font-weight: 600; display: flex; align-items: center; justify-content: space-between; box-shadow: 0 10px 30px rgba(239,68,68,0.4);"
    >
      <span>{{ errorMessage }}</span>
      <button @click="errorMessage = null" style="background: transparent; border: none; color: #fff; cursor: pointer; font-size: 1.2rem;">×</button>
    </div>

    <!-- 主交互工作区：全自适应现代 Grid 布局 -->
    <main class="main-content">
      <!-- 统计指标四卡片 -->
      <div class="stats-grid">
        <div class="glass-panel stat-card">
          <div>
            <div class="stat-label">运行模式</div>
            <div class="stat-value">{{ mode === 'practice' ? '自动跟进挑战' : '自由听音分析' }}</div>
          </div>
          <span class="badge badge-cyan">{{ mode === 'practice' ? '跟进' : '自由' }}</span>
        </div>

        <div class="glass-panel stat-card">
          <div>
            <div class="stat-label">当前连击 (COMBO)</div>
            <div class="stat-value font-mono" style="color: #f59e0b;">
              {{ comboCount }} <span style="font-size: 0.8rem; color: #94a3b8; font-weight: 400;">/ 最佳 {{ maxCombo }}</span>
            </div>
          </div>
          <span class="badge badge-purple">COMBO</span>
        </div>

        <div class="glass-panel stat-card">
          <div>
            <div class="stat-label">乐谱完成进度</div>
            <div class="stat-value font-mono" style="color: #38bdf8;">
              {{ Math.min(100, Math.round(((currentNoteIndex + (isScoreCompleted ? 1 : 0)) / activeNotesSequence.length) * 100)) }}%
            </div>
          </div>
          <div style="font-size: 0.8rem; color: #94a3b8; font-family: monospace;">
            音序 {{ currentNoteIndex + 1 }} / {{ activeNotesSequence.length }}
          </div>
        </div>

        <div class="glass-panel stat-card">
          <div>
            <div class="stat-label">进度控制</div>
            <div style="margin-top: 6px;">
              <button
                @click="resetProgress"
                class="btn-secondary"
                style="padding: 6px 12px; font-size: 0.78rem;"
              >
                从头重来
              </button>
            </div>
          </div>
          <span v-if="isScoreCompleted" class="badge badge-green">完整通过</span>
        </div>
      </div>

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
