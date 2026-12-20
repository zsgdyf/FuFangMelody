<script setup lang="ts">
defineProps<{
  notificationMessage: string | null
  hintMessage?: string | null
  errorMessage: string | null
}>()

const emit = defineEmits<{
  (e: 'closeNotification'): void
  (e: 'closeHint'): void
  (e: 'closeError'): void
}>()
</script>

<template>
  <!-- 固定悬浮提示层：确保移动端无论页面滚动至何处，点击麦克风后的报错或授权引导都立即可见 -->
  <div
    v-if="notificationMessage || hintMessage || errorMessage"
    class="app-alerts-layer"
    role="status"
    aria-live="polite"
  >
    <!-- 操作成功/通用通知 -->
    <div v-if="notificationMessage" class="app-alert-toast app-alert-info">
      <span class="app-alert-text">{{ notificationMessage }}</span>
      <button
        type="button"
        class="app-alert-close"
        aria-label="关闭通知"
        @click="emit('closeNotification')"
      >
        ×
      </button>
    </div>

    <!-- 麦克风授权等待 / 轻触激活引导提示 -->
    <div v-if="hintMessage" class="app-alert-toast app-alert-hint">
      <span class="app-alert-text">{{ hintMessage }}</span>
      <button
        type="button"
        class="app-alert-close"
        aria-label="关闭提示"
        @click="emit('closeHint')"
      >
        ×
      </button>
    </div>

    <!-- 错误警告（麦克风权限失败、非 HTTPS 环境等） -->
    <div v-if="errorMessage" class="app-alert-toast app-alert-error" role="alert">
      <span class="app-alert-text">{{ errorMessage }}</span>
      <button
        type="button"
        class="app-alert-close"
        aria-label="关闭错误提示"
        @click="emit('closeError')"
      >
        ×
      </button>
    </div>
  </div>
</template>
