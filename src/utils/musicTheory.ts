/**
 * 音高、MIDI 编号、简谱转换与声学计算核心库
 */

export interface PitchInfo {
  frequency: number      // 当前捕捉的原始赫兹频率 Hz
  midiNote: number       // 最近标准十二平均律 MIDI 编号 (0-127)
  noteName: string       // 科学音高名称 (e.g. "C4", "A4", "F#5")
  cents: number          // 相对该标准音高的偏差音分 (-50 ~ +50)
  jianpuText: string     // 简谱表示 (如 "1", "3", "5̇", "6̣")
  jianpuNumber: string   // 基本简谱数字 (1 ~ 7)
  octaveDots: number     // 八度点标注 (<0 表示下方低八度点数, >0 表示上方高八度点数)
  isAccidental: boolean  // 是否升降变音符
}

// 12 平均律音名映射表
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']

// 相对 C 自然大调 (C Major) 下，白键或半音对应的简谱 1~7 编号及符号
const C_MAJOR_JIANPU_MAP = [
  { num: '1', accidental: false },       // C -> 1
  { num: '#1', accidental: true },       // C# -> #1
  { num: '2', accidental: false },       // D -> 2
  { num: '#2', accidental: true },       // D# -> #2
  { num: '3', accidental: false },       // E -> 3
  { num: '4', accidental: false },       // F -> 4
  { num: '#4', accidental: true },       // F# -> #4
  { num: '5', accidental: false },       // G -> 5
  { num: '#5', accidental: true },       // G# -> #5
  { num: '6', accidental: false },       // A -> 6
  { num: '#6', accidental: true },       // A# -> #6
  { num: '7', accidental: false },       // B -> 7
]

/**
 * 将赫兹频率 (Hz) 转换为标准的 PitchInfo 详情信息
 * @param freq 当前探测的有效音频频率 (Hz)
 */
export function frequencyToPitchInfo(freq: number): PitchInfo | null {
  if (freq < 20 || freq > 5000 || isNaN(freq)) {
    return null
  }

  // 基础计算公式：MIDI = 69 + 12 * log2(freq / 440)
  const exactMidi = 69 + 12 * Math.log2(freq / 440)
  const midiNote = Math.round(exactMidi)
  
  // 计算音分差 (Cents Error): 1 个半音 = 100 cents
  const cents = Math.round((exactMidi - midiNote) * 100)
  
  const noteName = midiToNoteName(midiNote)
  const jianpuObj = midiToJianpu(midiNote)

  return {
    frequency: Math.round(freq * 10) / 10,
    midiNote,
    noteName,
    cents,
    jianpuText: jianpuObj.formattedText,
    jianpuNumber: jianpuObj.num,
    octaveDots: jianpuObj.octaveDots,
    isAccidental: jianpuObj.isAccidental,
  }
}

/**
 * 将 MIDI 编号转换为科学音高名 (如 60 -> C4, 69 -> A4)
 */
export function midiToNoteName(midi: number): string {
  const normalized = ((midi % 12) + 12) % 12
  const octave = Math.floor(midi / 12) - 1
  return `${NOTE_NAMES[normalized]}${octave}`
}

/**
 * 将科学音高名转换为 MIDI 编号 (如 C4 -> 60)
 */
export function noteNameToMidi(noteName: string): number {
  const match = noteName.match(/^([A-G])([#b]?)(-?\d+)$/i)
  if (!match) return 60
  const step = match[1].toUpperCase()
  const accidental = match[2]
  const octave = parseInt(match[3], 10)
  const baseIndex: Record<string, number> = {
    'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11
  }
  let index = baseIndex[step] ?? 0
  if (accidental === '#') index += 1
  else if (accidental === 'b') index -= 1
  return (octave + 1) * 12 + index
}

/**
 * 将 MIDI 编号转换为标准赫兹频率
 */
export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

/**
 * 把 MIDI 音高转换为简谱信息 (默认以 C4 = 中音 1 为参照)
 */
export function midiToJianpu(midi: number): {
  num: string
  octaveDots: number
  isAccidental: boolean
  formattedText: string
} {
  // C4 (60) 对应八度点为 0
  const normalized = ((midi % 12) + 12) % 12
  const octave = Math.floor(midi / 12) - 1
  const octaveDots = octave - 4 // C4(octave=4)为0; C5为+1高八度; C3为-1低八度

  const mapped = C_MAJOR_JIANPU_MAP[normalized]
  let formattedText = mapped.num

  if (octaveDots > 0) {
    // 增加上方高音标记点号
    formattedText += '·'.repeat(octaveDots)
  } else if (octaveDots < 0) {
    // 增加下方低音标记点号
    formattedText += '̣'.repeat(Math.abs(octaveDots))
  }

  return {
    num: mapped.num,
    octaveDots,
    isAccidental: mapped.accidental,
    formattedText,
  }
}

/**
 * 比较两个音高是否为同一个音（可选是否允许相同半音阶但不同八度）
 */
export function isPitchMatch(midi1: number, midi2: number, exactOctave = true): boolean {
  if (exactOctave) {
    return midi1 === midi2
  }
  return (midi1 % 12) === (midi2 % 12)
}
