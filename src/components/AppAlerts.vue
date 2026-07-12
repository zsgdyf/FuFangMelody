<script setup lang="ts">
defineProps<{
  notificationMessage: string | null
  errorMessage: string | null
}>()

const emit = defineEmits<{
  (e: 'closeNotification'): void
  (e: 'closeError'): void
}>()
</script>

<template>
  <div>
    <!-- 弹窗通知 -->
    <div
      v-if="notificationMessage"
      style="max-width: 720px; margin: 16px auto; padding: 12px 20px; border-radius: 14px; background: rgba(6, 182, 212, 0.95); color: #fff; font-size: 0.9rem; font-weight: 600; display: flex; align-items: center; justify-content: space-between; box-shadow: 0 10px 30px rgba(6,182,212,0.4);"
    >
      <span>{{ notificationMessage }}</span>
      <button @click="emit('closeNotification')" style="background: transparent; border: none; color: #fff; cursor: pointer; font-size: 1.2rem;">×</button>
    </div>

    <!-- 错误警告 -->
    <div
      v-if="errorMessage"
      style="max-width: 720px; margin: 16px auto; padding: 12px 20px; border-radius: 14px; background: rgba(239, 68, 68, 0.95); color: #fff; font-size: 0.9rem; font-weight: 600; display: flex; align-items: center; justify-content: space-between; box-shadow: 0 10px 30px rgba(239,68,68,0.4);"
    >
      <span>{{ errorMessage }}</span>
      <button @click="emit('closeError')" style="background: transparent; border: none; color: #fff; cursor: pointer; font-size: 1.2rem;">×</button>
    </div>
  </div>
</template>
