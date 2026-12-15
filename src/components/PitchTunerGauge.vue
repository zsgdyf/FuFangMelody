<script setup lang="ts">
import { computed } from 'vue'
import { SlidersHorizontal } from 'lucide-vue-next'
import { type PitchInfo, isPitchMatch } from '../utils/musicTheory'
import type { ScoreNoteItem } from '../utils/sampleScores'

const props = defineProps<{
  mode: 'practice' | 'free'
  currentPitch: PitchInfo | null
  targetNote: ScoreNoteItem | null
  isListening: boolean
  volumeRms: number
  noiseThreshold: number
}>()

const emit = defineEmits<{
  (e: 'update:noiseThreshold', value: number): void
}>()

/** 跟练模式判定通过的最大音分容差 */
const PASS_CENTS_TOLERANCE = 20

// 判断当前麦克风捕获音与模式对应的综合评判状态
const evaluationStatus = computed(() => {
  if (!props.isListening) {
    return { type: 'idle', label: '麦克风已关', color: '#64748b', activeGlow: false }
  }
  if (!props.currentPitch) {
    return { type: 'waiting', label: '等待弹奏声音...', color: '#94a3b8', activeGlow: false }
  }

  // 自由评测模式：不比对乐谱目标音，仅实时评估捕获音的音准偏差
  if (props.mode === 'free' || !props.targetNote) {
    const absCents = Math.abs(props.currentPitch.cents)
    if (absCents <= 15) {
      return {
        type: 'free-perfect',
        label: `音准精准 ${props.currentPitch.noteName} (简谱 ${props.currentPitch.jianpuText})`,
        color: '#10b981',
        activeGlow: true
      }
    }
    return {
      type: props.currentPitch.cents > 0 ? 'free-high' : 'free-low',
      label: `探测到 ${props.currentPitch.noteName} (${props.currentPitch.cents > 0 ? '偏高' : '偏低'})`,
      color: '#38bdf8',
      activeGlow: true
    }
  }

  // 跟练通关模式：比对目标音符与音分容差
  const isMatched = isPitchMatch(props.currentPitch.midiNote, props.targetNote.midi, true)

  if (isMatched) {
    const absCents = Math.abs(props.currentPitch.cents)
    if (absCents <= 15) {
      return {
        type: 'perfect',
        label: '完美音准 PERFECT!',
        color: '#10b981',
        activeGlow: true
      }
    } else if (absCents <= PASS_CENTS_TOLERANCE) {
      return {
        type: 'pass',
        label: '音准达标 (可微调至中心)',
        color: '#34d399',
        activeGlow: true
      }
    } else if (props.currentPitch.cents > 0) {
      return {
        type: 'high',
        label: '音名正确但偏高 (+Cents)',
        color: '#f59e0b',
        activeGlow: true
      }
    } else {
      return {
        type: 'low',
        label: '音名正确但偏低 (-Cents)',
        color: '#f59e0b',
        activeGlow: true
      }
    }
  }

  return {
    type: 'wrong',
    label: `偏离目标 (实弹 ${props.currentPitch.noteName} / 期望 ${props.targetNote.noteName})`,
    color: '#ef4444',
    activeGlow: false
  }
})

// 计算指针偏移百分比 (-50cents 到 +50cents)
const pointerPercentage = computed(() => {
  if (!props.currentPitch) return 50
  const cents = Math.max(-50, Math.min(50, props.currentPitch.cents))
  return ((cents + 50) / 100) * 100
})

function onThresholdInput(event: Event) {
  const value = Number((event.target as HTMLInputElement).value)
  if (!Number.isNaN(value)) {
    emit('update:noiseThreshold', value)
  }
}
</script>

<template>
  <div class="glass-panel">
    <!-- 头部栏 -->
    <div class="panel-header">
      <div class="panel-title-area">
        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
          <span class="badge badge-purple">实时音准监测</span>
          <h2>{{ mode === 'free' ? '自由调音与实时音高仪表盘' : '麦克风实时对比与差分调音仪表盘' }}</h2>
        </div>
      </div>

      <!-- 拾音能量条 + 环境底噪门限调节 -->
      <div class="tuner-audio-controls">
        <div style="display: flex; align-items: center; gap: 8px;">
          <span style="font-size: 0.78rem; color: var(--text-muted);">拾音能量</span>
          <div style="width: 96px; height: 8px; background: var(--surface-control); border-radius: 4px; overflow: hidden; border: 1px solid var(--border-color);">
            <div
              style="height: 100%; background: linear-gradient(90deg, #06b6d4, #10b981); transition: width 0.08s ease;"
              :style="{ width: `${Math.min(100, volumeRms * 100)}%` }"
            ></div>
          </div>
        </div>

        <label class="threshold-control" title="调高可过滤环境嘈杂底噪，调低可提升弱音灵敏度">
          <SlidersHorizontal :size="13" style="color: var(--text-muted);" />
          <span>底噪门限</span>
          <input
            type="range"
            min="0.004"
            max="0.08"
            step="0.002"
            :value="noiseThreshold"
            @input="onThresholdInput"
            class="threshold-slider"
          />
          <span class="font-mono" style="color: var(--accent-sky); min-width: 34px; text-align: right;">
            {{ Math.round(noiseThreshold * 1000) }}
          </span>
        </label>
      </div>
    </div>

    <!-- 3列对齐卡片区 (PC端3栏/手机端1栏清晰展示) -->
    <div class="pitch-comparison-grid">
      <!-- 1. 目标五线谱音高（自由模式展示自由演奏提示） -->
      <div class="pitch-card">
        <div class="pitch-card-header">
          <span>{{ mode === 'free' ? '当前测音模式' : '五线谱目标期望音' }}</span>
          <span class="badge badge-cyan">{{ mode === 'free' ? '自由评测' : '乐谱要求' }}</span>
        </div>

        <template v-if="mode === 'free'">
          <div class="pitch-main-display">
            <span class="pitch-note-huge" style="font-size: 1.9rem; color: var(--accent-sky);">FREE</span>
            <span class="pitch-jianpu-medium" style="font-size: 1rem; color: var(--text-secondary);">不限音高自由演奏</span>
          </div>
          <div style="font-size: 0.75rem; color: var(--text-muted);">
            实时显示任意演奏或人声的最近标准音高与音分偏差
          </div>
        </template>

        <template v-else>
          <div class="pitch-main-display">
            <span class="pitch-note-huge font-mono" style="color: var(--accent-sky);">
              {{ targetNote?.noteName || '--' }}
            </span>
            <span class="pitch-jianpu-medium">
              {{ targetNote ? `简谱 ${targetNote.jianpu}` : '--' }}
            </span>
          </div>
          <div style="font-size: 0.75rem; color: var(--text-muted);">
            音准标准：±15 音分完美，±{{ PASS_CENTS_TOLERANCE }} 音分稳定过关
          </div>
        </template>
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
          <span class="pitch-note-huge font-mono" :style="{ color: currentPitch ? 'var(--text-primary)' : 'var(--text-placeholder)' }">
            {{ currentPitch ? currentPitch.noteName : '--' }}
          </span>
          <span class="pitch-jianpu-medium" :style="{ color: currentPitch ? 'var(--accent-green)' : 'var(--text-placeholder)' }">
            {{ currentPitch ? `简谱 ${currentPitch.jianpuText}` : '' }}
          </span>
        </div>
        <div style="display: flex; justify-content: space-between; font-size: 0.75rem; color: var(--text-muted); font-family: monospace;">
          <span>频率: {{ currentPitch ? `${currentPitch.frequency} Hz` : '-- Hz' }}</span>
          <span>音差: {{ currentPitch ? `${currentPitch.cents > 0 ? '+' : ''}${currentPitch.cents} cents` : '0 cents' }}</span>
        </div>
      </div>

      <!-- 3. 对比综合评判 -->
      <div class="pitch-card" style="align-items: center; justify-content: center; text-align: center;">
        <div v-if="evaluationStatus.type === 'perfect'">
          <div style="font-size: 2.1rem; font-weight: 900; color: #10b981; letter-spacing: -0.02em;">
            PERFECT!
          </div>
          <div style="font-size: 0.8rem; color: var(--accent-emerald-sub); margin-top: 4px;">音调完美一致！自动推进中</div>
        </div>
        <div v-else-if="evaluationStatus.type === 'pass'">
          <div style="font-size: 1.8rem; font-weight: 900; color: var(--accent-green);">
            GOOD!
          </div>
          <div style="font-size: 0.8rem; color: var(--accent-pass-sub); margin-top: 4px;">音准已达标，保持稳定即自动过关</div>
        </div>
        <div v-else-if="evaluationStatus.type === 'free-perfect'">
          <div style="font-size: 1.85rem; font-weight: 900; color: #10b981;">
            音准精准
          </div>
          <div style="font-size: 0.8rem; color: var(--accent-emerald-sub); margin-top: 4px;">位于 ±15 音分理想中心区</div>
        </div>
        <div v-else-if="evaluationStatus.type === 'free-high' || evaluationStatus.type === 'free-low'">
          <div style="font-size: 1.6rem; font-weight: 800; color: var(--accent-sky);">
            {{ evaluationStatus.type === 'free-high' ? '当前音略偏高' : '当前音略偏低' }}
          </div>
          <div style="font-size: 0.8rem; color: var(--accent-sky-sub); margin-top: 4px;">参考下方音分刻度条微调至 0 中心线</div>
        </div>
        <div v-else-if="evaluationStatus.type === 'wrong'">
          <div style="font-size: 1.55rem; font-weight: 800; color: #ef4444;">偏离目标琴音</div>
          <div style="font-size: 0.8rem; color: var(--accent-red-sub); margin-top: 4px;">请核准乐谱上的音符或升降变音标记</div>
        </div>
        <div v-else-if="evaluationStatus.type === 'high' || evaluationStatus.type === 'low'">
          <div style="font-size: 1.55rem; font-weight: 800; color: var(--accent-gold);">音名相同但偏差超限</div>
          <div style="font-size: 0.8rem; color: var(--accent-amber-sub); margin-top: 4px;">请微调音高进入 ±{{ PASS_CENTS_TOLERANCE }} 音分安全区</div>
        </div>
        <div v-else style="color: var(--text-faint);">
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
            backgroundColor: !currentPitch ? '#334155' : Math.abs(currentPitch.cents) <= 15 ? '#10b981' : Math.abs(currentPitch.cents) <= PASS_CENTS_TOLERANCE ? '#34d399' : '#f59e0b'
          }"
        ></div>
      </div>
    </div>
  </div>
</template>
