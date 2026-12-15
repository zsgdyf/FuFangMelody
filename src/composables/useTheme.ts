import { ref, watch } from 'vue'

export type ThemeMode = 'dark' | 'light'

const THEME_STORAGE_KEY = 'fufangmelody-theme'

/**
 * 读取初始化主题：优先读取本地持久化偏好，默认保持深色主题
 */
function resolveInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark'
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (saved === 'light' || saved === 'dark') {
      return saved
    }
  } catch {
    // 忽略隐私模式或存储受限异常
  }
  const attr = document.documentElement.getAttribute('data-theme')
  return attr === 'light' ? 'light' : 'dark'
}

const currentTheme = ref<ThemeMode>(resolveInitialTheme())

function applyThemeToDom(theme: ThemeMode) {
  if (typeof document === 'undefined') return
  document.documentElement.setAttribute('data-theme', theme)
  document.documentElement.style.colorScheme = theme
}

// 启动时立即同步至根节点
applyThemeToDom(currentTheme.value)

watch(currentTheme, (nextTheme) => {
  applyThemeToDom(nextTheme)
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme)
  } catch {
    // 忽略存储写入异常
  }
})

/**
 * 全局深浅色主题状态组合式函数
 */
export function useTheme() {
  function toggleTheme() {
    currentTheme.value = currentTheme.value === 'dark' ? 'light' : 'dark'
  }

  function setTheme(theme: ThemeMode) {
    currentTheme.value = theme
  }

  return {
    theme: currentTheme,
    toggleTheme,
    setTheme,
  }
}
