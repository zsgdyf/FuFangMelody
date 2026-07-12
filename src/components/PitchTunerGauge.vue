<script setup lang="ts">
import { computed } from 'vue'
import { type PitchInfo, isPitchMatch } from '../utils/musicTheory'
import type { ScoreNoteItem } from '../utils/sampleScores'

const props = defineProps<{
  currentPitch: PitchInfo | null
  targetNote: ScoreNoteItem | null
  isListening: boolean
  volumeRms: number
}>()

// 判断当前麦克风捕获音与乐谱目标音的对比状态
const evaluationStatus = computed(() => {
  if (!props.isListening) return { type: 'idle', label: '麦克风已关', color: '#64748b', activeGlow: false }
  if (!props.currentPitch) return { type: 'waiting', label: '等待弹奏声音...', color: '#94a3b8', activeGlow: false }

  if (!props.targetNote) {
    return {
      type: 'free',
      label: `探测到音高 ${props.currentPitch.noteName} (简谱 ${props.currentPitch.jianpuText})`,
      color: '#38bdf8',
      activeGlow: true
    }
  }

  const isMatched = isPitchMatch(props.currentPitch.midiNote, props.targetNote.midi, true)

  if (isMatched) {
    if (Math.abs(props.currentPitch.cents) <= 15) {
      return {
        type: 'perfect',
        label: '完美音准 PERFECT!',
        color: '#10b981',
        activeGlow: true
      }
    } else if (props.currentPitch.cents > 15) {
      return {
        type: 'high',
        label: '音准略偏高 (+Cents)',
        color: '#f59e0b',
        activeGlow: true
      }
    } else {
      return {
        type: 'low',
        label: '音准略偏低 (-Cents)',
        color: '#f59e0b',
        activeGlow: true
      }
    }
  } else {
    return {
      type: 'wrong',
      label: `错音或偏离 (实弹 ${props.currentPitch.noteName} / 期望 ${props.targetNote.noteName})`,
      color: '#ef4444',
      activeGlow: false
    }
  }
})

// 计算指针偏移百分比 (-50cents 到 +50cents)
const pointerPercentage = computed(() => {
  if (!props.currentPitch) return 50
  const cents = Math.max(-50, Math.min(50, props.currentPitch.cents))
  return ((cents + 50) / 100) * 100
})
</script>

<template>
  <div class="glass-panel">
    <!-- 头部栏 -->
    <div class="panel-header">
      <div class="panel-title-area">
        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
          <span class="badge badge-purple">实时音准监测</span>
          <h2>麦克风实时对比与差分调音仪表盘</h2>
        </div>
      </div>

      <!-- 输入音量能量条 -->
      <div style="display: flex; align-items: center; gap: 10px;">
        <span style="font-size: 0.78rem; color: #94a3b8;">拾音能量</span>
        <div style="width: 100px; height: 8px; background: rgba(15, 23, 42, 0.8); border-radius: 4px; overflow: hidden; border: 1px solid var(--border-color);">
          <div
            style="height: 100%; background: linear-gradient(90deg, #06b6d4, #10b981); transition: width 0.08s ease;"
            :style="{ width: `${Math.min(100, volumeRms * 100)}%` }"
          ></div>
        </div>
      </div>
    </div>

    <!-- 3列对齐卡片区 (PC端3栏/手机端1栏清晰展示) -->
    <div class="pitch-comparison-grid">
      <!-- 1. 目标五线谱音高 -->
      <div class="pitch-card">
        <div class="pitch-card-header">
          <span>五线谱目标期望音</span>
          <span class="badge badge-cyan">乐谱要求</span>
        </div>
        <div class="pitch-main-display">
          <span class="pitch-note-huge font-mono" style="color: #38bdf8;">
            {{ targetNote?.noteName || '--' }}
          </span>
          <span class="pitch-jianpu-medium">
            {{ targetNote ? `简谱 ${targetNote.jianpu}` : '--' }}
          </span>
        </div>
        <div style="font-size: 0.75rem; color: #94a3b8;">
          十二平均律推荐度: ±15 音分范围完美契合
        </div>
      </div>

      <!-- 2. 麦克风实拍捕获 -->
      <div class="pitch-card" :class="{ 'active-glow': evaluationStatus.activeGlow }">
        <div class="pitch-card-header">
          <span>实拍音频采集</span>
          <span :style="{ color: evaluationStatus.color, fontWeight: 'bold' }">
            {{ evaluationStatus.label }}
          </span>
        </div>
        <div class="pitch-main-display">
          <span class="pitch-note-huge font-mono" :style="{ color: currentPitch ? '#fff' : '#475569' }">
            {{ currentPitch ? currentPitch.noteName : '--' }}
          </span>
          <span class="pitch-jianpu-medium" :style="{ color: currentPitch ? '#10b981' : '#475569' }">
            {{ currentPitch ? `简谱 ${currentPitch.jianpuText}` : '' }}
          </span>
        </div>
        <div style="display: flex; justify-content: space-between; font-size: 0.75rem; color: #94a3b8; font-family: monospace;">
          <span>频率: {{ currentPitch ? `${currentPitch.frequency} Hz` : '-- Hz' }}</span>
          <span>音差: {{ currentPitch ? `${currentPitch.cents > 0 ? '+' : ''}${currentPitch.cents} cents` : '0 cents' }}</span>
        </div>
      </div>

      <!-- 3. 对比综合评判 -->
      <div class="pitch-card" style="align-items: center; justify-content: center; text-align: center;">
        <div v-if="evaluationStatus.type === 'perfect'">
          <div style="font-size: 2.2rem; font-weight: 900; color: #10b981; letter-spacing: -0.02em;">
            PERFECT!
          </div>
          <div style="font-size: 0.8rem; color: #6ee7b7; margin-top: 4px;">音调完美一致！自动过关中</div>
        </div>
        <div v-else-if="evaluationStatus.type === 'wrong'">
          <div style="font-size: 1.6rem; font-weight: 800; color: #ef4444;">偏离目标琴音</div>
          <div style="font-size: 0.8rem; color: #fca5a5; margin-top: 4px;">请核准乐谱上的音符或升降变音标记</div>
        </div>
        <div v-else-if="evaluationStatus.type === 'high' || evaluationStatus.type === 'low'">
          <div style="font-size: 1.6rem; font-weight: 800; color: #f59e0b;">音名相同但微偏</div>
          <div style="font-size: 0.8rem; color: #fde047; margin-top: 4px;">可以按照下方调音条轻微修正力度或琴调</div>
        </div>
        <div v-else style="color: #64748b;">
          <div style="font-size: 1.3rem; font-weight: 700;">待侦听声音</div>
          <div style="font-size: 0.78rem; margin-top: 4px;">开启麦克风后弹奏钢琴或演唱</div>
        </div>
      </div>
    </div>

    <!-- 精细音分刻度条 (-50 to +50 Cents) -->
    <div class="tuner-gauge-wrapper">
      <div class="tuner-scale-labels font-mono">
        <span>-50 Cents (偏低)</span>
        <span style="color: #10b981; font-weight: 700;">0 Cents (完美音高安全区)</span>
        <span>+50 Cents (偏高)</span>
      </div>

      <div class="tuner-bar">
        <!-- 绿色最佳命中安全带 -->
        <div class="tuner-safe-zone"></div>
        <div class="tuner-center-line"></div>

        <!-- 实时指示指针 -->
        <div
          class="tuner-pointer"
          :style="{
            left: `${pointerPercentage}%`,
            backgroundColor: !currentPitch ? '#334155' : Math.abs(currentPitch.cents) <= 15 ? '#10b981' : '#f59e0b'
          }"
        ></div>
      </div>
    </div>
  </div>
</template>
