import { ref, onUnmounted, type Ref } from 'vue'
import { PitchDetector } from 'pitchy'
import { frequencyToPitchInfo, type PitchInfo } from '../utils/musicTheory'

type LegacyGetUserMedia = (
  constraints: MediaStreamConstraints,
  onSuccess: (stream: MediaStream) => void,
  onError: (err: unknown) => void
) => void

type NavigatorWithLegacyMedia = Navigator & {
  getUserMedia?: LegacyGetUserMedia
  webkitGetUserMedia?: LegacyGetUserMedia
  mozGetUserMedia?: LegacyGetUserMedia
}

type WindowWithWebkitAudio = Window & {
  webkitAudioContext?: typeof AudioContext
}

/** 获取旧版前缀的 getUserMedia 实现（兼容老旧移动端浏览器/WebView） */
function getLegacyGetUserMedia(): LegacyGetUserMedia | null {
  const nav = navigator as NavigatorWithLegacyMedia
  const legacyFn = nav.getUserMedia || nav.webkitGetUserMedia || nav.mozGetUserMedia
  return typeof legacyFn === 'function' ? legacyFn.bind(nav) : null
}

/** 检测是否处于常见 App 内置浏览器（微信、QQ、钉钉、抖音等 WebView） */
function isInAppBrowser(): boolean {
  const ua = navigator.userAgent || ''
  return /MicroMessenger|QQ\/|MQQBrowser|DingTalk|Weibo|AlipayClient|BytedanceWebview|aweme|xhs|XiaoHongShu/i.test(ua)
}

/** 检测当前页面是否满足浏览器麦克风 API 要求的安全上下文（HTTPS 或 localhost） */
function isSecureContextForMicrophone(): boolean {
  if (typeof window.isSecureContext === 'boolean') {
    return window.isSecureContext
  }
  const { protocol, hostname } = window.location
  return (
    protocol === 'https:' ||
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '[::1]'
  )
}

/** 统一封装麦克风流获取，优先调用标准 mediaDevices，必要时降级到旧版 API */
function requestUserMediaStream(constraints: MediaStreamConstraints): Promise<MediaStream> {
  if (navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function') {
    return navigator.mediaDevices.getUserMedia(constraints)
  }

  const legacyGetUserMedia = getLegacyGetUserMedia()
  if (legacyGetUserMedia) {
    return new Promise<MediaStream>((resolve, reject) => {
      legacyGetUserMedia(constraints, resolve, reject)
    })
  }

  return Promise.reject(new Error('MEDIA_DEVICES_UNAVAILABLE'))
}

/** 提取 DOMException 或普通错误对象的名称与描述 */
function extractErrorInfo(err: unknown): { name: string; message: string } {
  if (err && typeof err === 'object') {
    const obj = err as { name?: unknown; message?: unknown }
    return {
      name: typeof obj.name === 'string' ? obj.name : '',
      message: typeof obj.message === 'string' ? obj.message : ''
    }
  }
  return { name: '', message: String(err ?? '') }
}

/** 判断该错误是否属于无需降级约束即可确认的终态错误（权限拒绝/安全限制/无设备） */
function shouldSkipConstraintFallback(errorName: string): boolean {
  return [
    'NotAllowedError',
    'PermissionDeniedError',
    'SecurityError',
    'NotFoundError',
    'DevicesNotFoundError'
  ].includes(errorName)
}

/** 将各类移动端/桌面端麦克风异常转换为可执行的中文排查指引 */
function formatMicrophoneError(err: unknown): string {
  const { name, message } = extractErrorInfo(err)
  const inApp = isInAppBrowser()
  const secure = isSecureContextForMicrophone()

  if (!secure) {
    return '当前页面使用非加密 HTTP 访问，移动浏览器出于安全限制禁止调用麦克风。请改用 HTTPS 网址打开本页面。'
  }

  if (message === 'MEDIA_DEVICES_UNAVAILABLE') {
    if (inApp) {
      return '当前内置浏览器不支持网页麦克风采集，请点击右上角菜单选择「在系统浏览器中打开」（如 Safari / Chrome）。'
    }
    return '当前浏览器不支持麦克风采集接口（MediaDevices 不可用），请升级或更换 Safari / Chrome 浏览器。'
  }

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    if (inApp) {
      return '麦克风权限被拒绝或当前内置浏览器限制了授权。请点击右上角选择「在系统浏览器中打开」，并允许使用麦克风。'
    }
    return '麦克风权限未开启（NotAllowedError）。请在浏览器地址栏权限设置中允许麦克风，并检查手机「系统设置 → 对应浏览器 → 麦克风」是否已开启。'
  }

  if (name === 'SecurityError') {
    return '浏览器安全策略禁止使用麦克风（SecurityError），请确认通过 HTTPS 直接访问页面且未在受限内嵌窗口中打开。'
  }

  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return '未检测到可用的麦克风设备（NotFoundError），请检查手机麦克风或外接耳机连接状态。'
  }

  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return '麦克风当前无法读取，可能正被通话、录音或其他应用占用（NotReadableError），请关闭占用应用后重试。'
  }

  if (name === 'OverconstrainedError' || name === 'ConstraintNotSatisfiedError') {
    return '当前设备麦克风不支持所请求的音频采集参数（OverconstrainedError），请尝试更换系统浏览器。'
  }

  if (name === 'AbortError') {
    return '麦克风启动过程被系统中断（AbortError），请重新点击「开启麦克风听音」。'
  }

  const detail = name || message
  return detail
    ? `无法开启麦克风（${detail}），请检查浏览器与系统麦克风权限，或换用 Safari / Chrome 重试。`
    : '无法开启麦克风权限，请检查浏览器权限设置或设备连接。'
}

/** 带超时保护地恢复 AudioContext，防止部分移动端浏览器在自动播放策略下永久挂起 Promise */
async function tryResumeAudioContext(ctx: AudioContext, timeoutMs = 1000): Promise<void> {
  if (ctx.state === 'running') return
  try {
    await Promise.race([
      ctx.resume(),
      new Promise<void>((resolve) => {
        window.setTimeout(resolve, timeoutMs)
      })
    ])
  } catch {
    // 某些移动端浏览器需要在后续用户触控时二次恢复，交由手势监听器兜底
  }
}

export function usePitchDetector(keyFifthsRef?: Ref<number>) {
  const isListening = ref(false)
  const isRequesting = ref(false)
  const volumeRms = ref(0)
  const noiseThreshold = ref(0.015) // 默认环境音门限，过滤安静环境底噪
  const currentPitch = ref<PitchInfo | null>(null)
  const clarity = ref(0)
  const errorMessage = ref<string | null>(null)
  const statusHint = ref<string | null>(null)

  let audioContext: AudioContext | null = null
  let analyserNode: AnalyserNode | null = null
  let sourceNode: MediaStreamAudioSourceNode | null = null
  let silentGainNode: GainNode | null = null
  let mediaStream: MediaStream | null = null
  let animationFrameId: number | null = null
  let slowPermissionTimer: number | null = null
  /** 递增请求序列号，用于安全取消过期或并发的异步权限请求 */
  let activeRequestSeq = 0
  let gestureUnlockCleanup: (() => void) | null = null

  function clearSlowPermissionTimer() {
    if (slowPermissionTimer !== null) {
      clearTimeout(slowPermissionTimer)
      slowPermissionTimer = null
    }
  }

  function removeGestureUnlockListeners() {
    if (gestureUnlockCleanup) {
      gestureUnlockCleanup()
      gestureUnlockCleanup = null
    }
  }

  /** 若移动端系统弹窗打断导致 AudioContext 仍处于挂起态，在用户下一次轻触页面时自动恢复 */
  function attachGestureUnlockIfNeeded(ctx: AudioContext) {
    removeGestureUnlockListeners()
    if (ctx.state === 'running') return

    statusHint.value = '麦克风已授权，请轻触屏幕任意位置以激活音频监听。'

    const handleGesture = () => {
      if (!audioContext || audioContext !== ctx) {
        removeGestureUnlockListeners()
        return
      }
      ctx.resume().then(() => {
        if (ctx.state === 'running') {
          statusHint.value = null
          removeGestureUnlockListeners()
        }
      }).catch(() => {})
    }

    window.addEventListener('touchstart', handleGesture, { passive: true })
    window.addEventListener('pointerdown', handleGesture, { passive: true })
    window.addEventListener('click', handleGesture, { passive: true })

    gestureUnlockCleanup = () => {
      window.removeEventListener('touchstart', handleGesture)
      window.removeEventListener('pointerdown', handleGesture)
      window.removeEventListener('click', handleGesture)
    }
  }

  /** 释放音频流与节点资源（不修改 errorMessage，供内部重试或异常收尾复用） */
  function releaseAudioResources() {
    clearSlowPermissionTimer()
    removeGestureUnlockListeners()

    if (animationFrameId !== null) {
      cancelAnimationFrame(animationFrameId)
      animationFrameId = null
    }

    if (sourceNode) {
      try {
        sourceNode.disconnect()
      } catch {
        // 忽略重复断开异常
      }
      sourceNode = null
    }

    if (analyserNode) {
      try {
        analyserNode.disconnect()
      } catch {
        // 忽略重复断开异常
      }
      analyserNode = null
    }

    if (silentGainNode) {
      try {
        silentGainNode.disconnect()
      } catch {
        // 忽略重复断开异常
      }
      silentGainNode = null
    }

    if (mediaStream) {
      mediaStream.getTracks().forEach((track) => {
        track.onended = null
        track.stop()
      })
      mediaStream = null
    }

    if (audioContext) {
      audioContext.onstatechange = null
      if (audioContext.state !== 'closed') {
        audioContext.close().catch(() => {})
      }
      audioContext = null
    }
  }

  /**
   * 开启麦克风捕捉与实时音频处理
   * 注意：必须在用户点击事件的同步调用栈内立刻创建 AudioContext 并发起 getUserMedia，
   * 否则 iOS Safari / 移动端 WebView 会因用户手势过期导致无法弹窗或 AudioContext 永久挂起。
   */
  async function startListening() {
    // 防止在请求权限期间重复点击触发并发硬件抢占
    if (isRequesting.value) return

    errorMessage.value = null
    statusHint.value = null

    // 1. 前置环境校验（同步完成，保证精准反馈而非静默失败）
    if (!isSecureContextForMicrophone()) {
      errorMessage.value = formatMicrophoneError(new Error('INSECURE_CONTEXT'))
      return
    }

    const hasMediaApi =
      Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function') ||
      Boolean(getLegacyGetUserMedia())

    if (!hasMediaApi) {
      errorMessage.value = formatMicrophoneError(new Error('MEDIA_DEVICES_UNAVAILABLE'))
      return
    }

    const AudioCtxClass = window.AudioContext || (window as WindowWithWebkitAudio).webkitAudioContext
    if (!AudioCtxClass) {
      errorMessage.value = '当前浏览器不支持 Web Audio API，无法进行实时音高识别，请更换 Safari / Chrome 浏览器。'
      return
    }

    // 清理旧资源并生成新请求序号
    releaseAudioResources()
    const requestSeq = ++activeRequestSeq
    isRequesting.value = true

    // 2. 同步预创建并预热 AudioContext（切勿在此处 await，避免破坏随后 getUserMedia 的用户手势上下文）
    let localAudioCtx: AudioContext | null = null
    try {
      localAudioCtx = new AudioCtxClass()
      audioContext = localAudioCtx
      if (localAudioCtx.state === 'suspended') {
        localAudioCtx.resume().catch(() => {})
      }
    } catch (err: unknown) {
      isRequesting.value = false
      releaseAudioResources()
      console.error('创建 AudioContext 失败:', err)
      errorMessage.value = '音频引擎初始化失败，请刷新页面或更换浏览器重试。'
      return
    }

    // 若长时间未收到系统权限框回应（常见于部分移动端 WebView 静默拦截），及时给出可见引导
    slowPermissionTimer = window.setTimeout(() => {
      if (isRequesting.value && activeRequestSeq === requestSeq) {
        statusHint.value = isInAppBrowser()
          ? '等待麦克风授权中… 若未弹出授权提示，请点击右上角「在系统浏览器中打开」后再试。'
          : '等待浏览器麦克风授权中… 请在弹窗中点击「允许」，若未见弹窗请检查浏览器或系统麦克风权限。'
      }
    }, 4000)

    try {
      // 3. 在同一同步调用栈发起标准麦克风请求；若因严格音频约束在部分手机不兼容则自动降级重试
      let stream: MediaStream
      try {
        stream = await requestUserMediaStream({
          audio: {
            echoCancellation: false,
            autoGainControl: false,
            noiseSuppression: false
          }
        })
      } catch (primaryErr: unknown) {
        const { name } = extractErrorInfo(primaryErr)
        if (shouldSkipConstraintFallback(name) || activeRequestSeq !== requestSeq) {
          throw primaryErr
        }
        // 部分安卓定制系统或移动 WebView 不支持禁用回声消除/降噪等对象参数，自动回退至通用约束
        console.warn('高保真音频约束不被当前设备支持，自动降级为通用麦克风约束重试:', primaryErr)
        stream = await requestUserMediaStream({ audio: true })
      }

      // 若等待授权期间用户点击了取消或组件已卸载，立即释放刚拿到的麦克风流
      if (activeRequestSeq !== requestSeq) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }

      const audioTracks = stream.getAudioTracks()
      if (audioTracks.length === 0) {
        stream.getTracks().forEach((track) => track.stop())
        throw new DOMException('未获取到有效音频轨道', 'NotFoundError')
      }

      mediaStream = stream
      clearSlowPermissionTimer()

      // 监听系统强行收回麦克风（如来电、切后台或被其他语音应用抢占）
      audioTracks.forEach((track) => {
        track.onended = () => {
          if (isListening.value && mediaStream === stream) {
            stopListening()
            errorMessage.value = '麦克风连接已被系统中断，请重新点击「开启麦克风听音」。'
          }
        }
      })

      // 4. 权限弹窗消失后，在 iOS 上 AudioContext 可能转为 suspended/interrupted，需带超时保护再次激活
      await tryResumeAudioContext(localAudioCtx, 1000)
      if (activeRequestSeq !== requestSeq) {
        releaseAudioResources()
        return
      }

      // 监听 AudioContext 状态变化（如 iOS 切后台回来自动恢复或提示轻触）
      localAudioCtx.onstatechange = () => {
        if (!isListening.value || audioContext !== localAudioCtx) return
        if (localAudioCtx.state === 'running') {
          statusHint.value = null
          removeGestureUnlockListeners()
        } else if (localAudioCtx.state === 'suspended' || (localAudioCtx.state as string) === 'interrupted') {
          localAudioCtx.resume().catch(() => {})
          attachGestureUnlockIfNeeded(localAudioCtx)
        }
      }

      analyserNode = localAudioCtx.createAnalyser()
      analyserNode.fftSize = 2048

      sourceNode = localAudioCtx.createMediaStreamSource(stream)
      // 通过增益为 0 的静音节点连至 destination：既不产生任何回声啸叫，又能防止部分 iOS/Android 浏览器优化掉未接入输出的音频管线
      silentGainNode = localAudioCtx.createGain()
      silentGainNode.gain.value = 0

      sourceNode.connect(analyserNode)
      analyserNode.connect(silentGainNode)
      silentGainNode.connect(localAudioCtx.destination)

      const detector = PitchDetector.forFloat32Array(analyserNode.fftSize)
      const inputBuffer = new Float32Array(detector.inputLength)
      const supportsFloatTimeDomain = typeof analyserNode.getFloatTimeDomainData === 'function'
      const fallbackByteBuffer = supportsFloatTimeDomain ? null : new Uint8Array(analyserNode.fftSize)

      isRequesting.value = false
      isListening.value = true
      statusHint.value = null

      if (localAudioCtx.state !== 'running') {
        attachGestureUnlockIfNeeded(localAudioCtx)
      }

      // 持续高帧率循环监测音高
      const updatePitch = () => {
        if (!isListening.value || !analyserNode || !audioContext) return

        if (supportsFloatTimeDomain) {
          analyserNode.getFloatTimeDomainData(inputBuffer)
        } else if (fallbackByteBuffer) {
          // 兼容早期 iOS Safari / 低版本 WebView 缺少 getFloatTimeDomainData 的情况
          analyserNode.getByteTimeDomainData(fallbackByteBuffer)
          for (let i = 0; i < inputBuffer.length; i++) {
            inputBuffer[i] = (fallbackByteBuffer[i] - 128) / 128
          }
        }

        // 计算音频时域能量 RMS (均方根音量)
        let sumSquares = 0
        for (let i = 0; i < inputBuffer.length; i++) {
          sumSquares += inputBuffer[i] * inputBuffer[i]
        }
        const rms = Math.sqrt(sumSquares / inputBuffer.length)
        volumeRms.value = Math.min(1, rms * 5)

        // 只有当音量超过设定阈值时才做主频分析，防底噪扰动
        if (rms >= noiseThreshold.value) {
          const [pitchFreq, pitchClarity] = detector.findPitch(inputBuffer, audioContext.sampleRate)
          clarity.value = pitchClarity

          // 清晰度 >= 0.85 且处于 88 键标准钢琴基频范围内 (A0 27.5Hz ~ C8 4186Hz)
          if (pitchClarity > 0.85 && pitchFreq >= 27.5 && pitchFreq <= 4186) {
            const info = frequencyToPitchInfo(pitchFreq, keyFifthsRef?.value ?? 0)
            if (info) {
              currentPitch.value = info
            }
          }
        } else {
          // 声音回落时稍微延缓清除，避免界面闪烁
          if (rms < noiseThreshold.value * 0.4) {
            currentPitch.value = null
            clarity.value = 0
          }
        }

        animationFrameId = requestAnimationFrame(updatePitch)
      }

      updatePitch()
    } catch (err: unknown) {
      if (activeRequestSeq !== requestSeq) {
        return
      }
      console.error('启动麦克风失败:', err)
      isRequesting.value = false
      isListening.value = false
      statusHint.value = null
      releaseAudioResources()
      errorMessage.value = formatMicrophoneError(err)
    }
  }

  /**
   * 停止麦克风、取消挂起中的权限请求并释放所有音频资源
   */
  function stopListening() {
    activeRequestSeq++
    isRequesting.value = false
    isListening.value = false
    statusHint.value = null
    currentPitch.value = null
    volumeRms.value = 0
    clarity.value = 0
    releaseAudioResources()
  }

  onUnmounted(() => {
    stopListening()
  })

  return {
    isListening,
    isRequesting,
    volumeRms,
    noiseThreshold,
    currentPitch,
    clarity,
    errorMessage,
    statusHint,
    startListening,
    stopListening
  }
}
