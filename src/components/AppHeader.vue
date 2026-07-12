<script setup lang="ts">
import { PRESET_SCORES } from '../utils/sampleScores'

defineProps<{
  selectedScoreId: string
  mode: 'practice' | 'free'
  isListening: boolean
}>()

const emit = defineEmits<{
  (e: 'selectScore', event: Event): void
  (e: 'fileUpload', event: Event): void
  (e: 'update:mode', mode: 'practice' | 'free'): void
  (e: 'toggleMicrophone'): void
}>()

/** 转发乐谱下拉切换事件 */
function onScoreSelectChange(event: Event) {
  emit('selectScore', event)
}

/** 转发五线谱图片或 XML 上传事件 */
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
            @click="emit('update:mode', 'practice')"
            class="mode-btn"
            :class="{ 'active': mode === 'practice' }"
          >
            跟练通关
          </button>
          <button
            @click="emit('update:mode', 'free')"
            class="mode-btn"
            :class="{ 'active': mode === 'free' }"
          >
            自由评测
          </button>
        </div>

        <!-- 麦克风按钮 -->
        <button
          @click="emit('toggleMicrophone')"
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
</template>
