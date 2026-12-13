import { midiToFreq } from './musicTheory'

/** 全局共享的 AudioContext 单例，防止多次实例化导致浏览器上限或内存泄漏 */
let sharedAudioContext: AudioContext | null = null

/**
 * 获取或激活共享的 AudioContext
 */
function getAudioContext(): AudioContext {
  if (!sharedAudioContext || sharedAudioContext.state === 'closed') {
    const AudioCtxClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    sharedAudioContext = new AudioCtxClass()
  }

  // 恢复被浏览器挂起的音频上下文
  if (sharedAudioContext.state === 'suspended') {
    sharedAudioContext.resume().catch(() => {})
  }

  return sharedAudioContext
}

/**
 * 使用 Web Audio 合成高质感钢琴延音音色（含防爆音淡入与播放后自动释放节点）
 * @param midi 标准 MIDI 编号 (0-127)
 * @param durationSec 发声与延音时长（秒）
 */
export function playPianoNote(midi: number, durationSec = 1.2): void {
  try {
    const ctx = getAudioContext()
    const now = ctx.currentTime
    const freq = midiToFreq(midi)
    const safeDuration = Math.max(0.18, durationSec)

    const osc1 = ctx.createOscillator()
    const osc2 = ctx.createOscillator()
    const gain = ctx.createGain()

    // 基频使用三角波模拟钢琴琴弦共振，二次谐波使用正弦波丰富音色饱满度
    osc1.type = 'triangle'
    osc1.frequency.setValueAtTime(freq, now)

    osc2.type = 'sine'
    osc2.frequency.setValueAtTime(freq * 2, now)

    // 音量包络：5ms 极速淡入避免数字爆音 (click)，随后指数衰减形成自然钢琴延音
    gain.gain.setValueAtTime(0.001, now)
    gain.gain.linearRampToValueAtTime(0.36, now + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.001, now + safeDuration)

    osc1.connect(gain)
    osc2.connect(gain)
    gain.connect(ctx.destination)

    osc1.onended = () => {
      osc1.disconnect()
      osc2.disconnect()
      gain.disconnect()
    }

    osc1.start(now)
    osc2.start(now)
    osc1.stop(now + safeDuration + 0.02)
    osc2.stop(now + safeDuration + 0.02)
  } catch (err) {
    console.warn('播放音符音频异常:', err)
  }
}
