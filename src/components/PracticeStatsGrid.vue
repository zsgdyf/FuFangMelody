<script setup lang="ts">
import { computed } from 'vue'
import { RotateCcw } from 'lucide-vue-next'

const props = defineProps<{
  mode: 'practice' | 'free'
  comboCount: number
  maxCombo: number
  correctCount: number
  totalAttemptCount: number
  currentNoteIndex: number
  totalNotes: number
  isScoreCompleted: boolean
}>()

const emit = defineEmits<{
  (e: 'resetProgress'): void
}>()

const progressPercent = computed(() => {
  if (props.totalNotes <= 0) return 0
  return Math.min(100, Math.round(((props.currentNoteIndex + (props.isScoreCompleted ? 1 : 0)) / props.totalNotes) * 100))
})

const accuracyText = computed(() => {
  if (props.totalAttemptCount <= 0) return '--'
  return `${Math.round((props.correctCount / props.totalAttemptCount) * 100)}%`
})
</script>

<template>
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
        <div class="stat-label">连击与准确率</div>
        <div class="stat-value font-mono" style="color: var(--accent-gold);">
          {{ comboCount }}
          <span style="font-size: 0.78rem; color: var(--text-muted); font-weight: 400;">
            / 最佳 {{ maxCombo }} · 准确 {{ accuracyText }}
          </span>
        </div>
      </div>
      <span class="badge badge-purple">COMBO</span>
    </div>

    <div class="glass-panel stat-card">
      <div>
        <div class="stat-label">乐谱完成进度</div>
        <div class="stat-value font-mono" style="color: var(--accent-sky);">
          {{ progressPercent }}%
        </div>
      </div>
      <div style="font-size: 0.8rem; color: var(--text-muted); font-family: monospace;">
        音序 {{ totalNotes > 0 ? currentNoteIndex + 1 : 0 }} / {{ totalNotes }}
      </div>
    </div>

    <div class="glass-panel stat-card">
      <div>
        <div class="stat-label">进度控制</div>
        <div style="margin-top: 6px;">
          <button
            @click="emit('resetProgress')"
            class="btn-secondary"
            style="padding: 6px 12px; font-size: 0.78rem;"
          >
            <RotateCcw :size="14" />
            <span>从头重来</span>
          </button>
        </div>
      </div>
      <span v-if="isScoreCompleted" class="badge badge-green">完整通过</span>
    </div>
  </div>
</template>
