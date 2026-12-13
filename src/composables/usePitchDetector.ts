import { ref, onUnmounted, type Ref } from 'vue'
import { PitchDetector } from 'pitchy'
import { frequencyToPitchInfo, type PitchInfo } from '../utils/musicTheory'

export function usePitchDetector(keyFifthsRef?: Ref<number>) {
  const isListening = ref(false)
  const volumeRms = ref(0)
  const noiseThreshold = ref(0.015) // 默认环境音门限，过滤安静环境底噪
  const currentPitch = ref<PitchInfo | null>(null)
  const clarity = ref(0)
  const errorMessage = ref<string | null>(null)

  let audioContext: AudioContext | null = null
  let analyserNode: AnalyserNode | null = null
  let mediaStream: MediaStream | null = null
  let animationFrameId: number | null = null

  /**
   * 开启麦克风捕捉与实时音频处理
   */
  async function startListening() {
    errorMessage.value = null

    try {
      mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          autoGainControl: false,
          noiseSuppression: false
        }
      })

      const AudioCtxClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
      audioContext = new AudioCtxClass()

      analyserNode = audioContext.createAnalyser()
      analyserNode.fftSize = 2048

      const sourceNode = audioContext.createMediaStreamSource(mediaStream)
      sourceNode.connect(analyserNode)

      const detector = PitchDetector.forFloat32Array(analyserNode.fftSize)
      const inputBuffer = new Float32Array(detector.inputLength)

      isListening.value = true

      // 持续高帧率循环监测音高
      const updatePitch = () => {
        if (!isListening.value || !analyserNode || !audioContext) return

        analyserNode.getFloatTimeDomainData(inputBuffer)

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
      console.error('启动麦克风失败:', err)
      errorMessage.value = '无法开启麦克风权限，请检查浏览器权限设置或设备连接'
      isListening.value = false
    }
  }

  /**
   * 停止麦克风与释放资源
   */
  function stopListening() {
    isListening.value = false
    currentPitch.value = null
    volumeRms.value = 0
    clarity.value = 0

    if (animationFrameId) {
      cancelAnimationFrame(animationFrameId)
      animationFrameId = null
    }

    if (mediaStream) {
      mediaStream.getTracks().forEach((track) => track.stop())
      mediaStream = null
    }

    if (audioContext && audioContext.state !== 'closed') {
      audioContext.close()
      audioContext = null
    }
  }

  onUnmounted(() => {
    stopListening()
  })

  return {
    isListening,
    volumeRms,
    noiseThreshold,
    currentPitch,
    clarity,
    errorMessage,
    startListening,
    stopListening
  }
}
