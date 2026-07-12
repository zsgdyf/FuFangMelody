<script setup lang="ts">
defineProps<{
  mode: 'practice' | 'free'
  comboCount: number
  maxCombo: number
  currentNoteIndex: number
  totalNotes: number
  isScoreCompleted: boolean
}>()

const emit = defineEmits<{
  (e: 'resetProgress'): void
}>()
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
          {{ totalNotes > 0 ? Math.min(100, Math.round(((currentNoteIndex + (isScoreCompleted ? 1 : 0)) / totalNotes) * 100)) : 0 }}%
        </div>
      </div>
      <div style="font-size: 0.8rem; color: #94a3b8; font-family: monospace;">
        音序 {{ currentNoteIndex + 1 }} / {{ totalNotes }}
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
            从头重来
          </button>
        </div>
      </div>
      <span v-if="isScoreCompleted" class="badge badge-green">完整通过</span>
    </div>
  </div>
</template>
