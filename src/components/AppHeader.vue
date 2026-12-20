<script setup lang="ts">
import { Upload, Mic, MicOff, Loader2, Sun, Moon } from 'lucide-vue-next'
import { PRESET_SCORES } from '../utils/sampleScores'
import type { ThemeMode } from '../composables/useTheme'

defineProps<{
  selectedScoreId: string
  mode: 'practice' | 'free'
  isListening: boolean
  isRequestingMic: boolean
  theme: ThemeMode
}>()

const emit = defineEmits<{
  (e: 'selectScore', event: Event): void
  (e: 'fileUpload', event: Event): void
  (e: 'update:mode', mode: 'practice' | 'free'): void
  (e: 'toggleMicrophone'): void
  (e: 'toggleTheme'): void
}>()

/** 转发乐谱下拉切换事件 */
function onScoreSelectChange(event: Event) {
  emit('selectScore', event)
}

/** 转发五线谱图片或 XML 上传事件，并在读取后重置 input 以便支持重复上传同名文件 */
function handleFileUpload(event: Event) {
  emit('fileUpload', event)
}
</script>

<template>
  <!-- 顶部极感导航栏（支持移动端折叠响应式） -->
  <header class="app-header">
    <div class="header-inner">
      <div class="brand-section">
        <div class="brand-logo">♪</div>
        <div class="brand-titles">
          <h1><span class="gradient-text">PianoOMR</span> · 钢琴五线谱读谱 & 音准比对系统</h1>
          <p>五线谱读谱 · 简谱智能双向对准 · 麦克风音频跟练检测</p>
        </div>
      </div>

      <!-- 顶部操作栏 -->
      <div class="header-controls">
        <!-- 上传五线谱图片或 XML/MXL -->
        <label class="btn-secondary">
          <Upload :size="15" />
          <span>上传图片/XML/MXL</span>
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
            type="button"
            @click="emit('update:mode', 'practice')"
            class="mode-btn"
            :class="{ 'active': mode === 'practice' }"
          >
            跟练通关
          </button>
          <button
            type="button"
            @click="emit('update:mode', 'free')"
            class="mode-btn"
            :class="{ 'active': mode === 'free' }"
          >
            自由评测
          </button>
        </div>

        <!-- 深浅色主题切换 -->
        <button
          type="button"
          @click="emit('toggleTheme')"
          class="btn-secondary theme-toggle-btn"
          :title="theme === 'dark' ? '切换至浅色主题' : '切换至深色主题'"
          :aria-label="theme === 'dark' ? '切换至浅色主题' : '切换至深色主题'"
        >
          <Sun v-if="theme === 'dark'" :size="15" />
          <Moon v-else :size="15" />
          <span>{{ theme === 'dark' ? '浅色' : '深色' }}</span>
        </button>

        <!-- 麦克风按钮 -->
        <button
          type="button"
          @click="emit('toggleMicrophone')"
          class="btn-primary"
          :class="{ 'recording': isListening, 'requesting': isRequestingMic }"
          :aria-busy="isRequestingMic"
        >
          <Loader2 v-if="isRequestingMic" :size="16" class="icon-spin" />
          <MicOff v-else-if="isListening" :size="16" />
          <Mic v-else :size="16" />
          <span>{{ isRequestingMic ? '请求权限中...' : isListening ? '停止麦克风监测' : '开启麦克风听音' }}</span>
        </button>
      </div>
    </div>
  </header>
</template>
