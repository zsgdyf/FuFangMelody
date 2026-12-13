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

// 相对主音 (半音偏移 0~11) 的首调简谱映射表
const SCALE_JIANPU_MAP = [
  { num: '1', accidental: false },       // 0 -> 1
  { num: '#1', accidental: true },       // 1 -> #1
  { num: '2', accidental: false },       // 2 -> 2
  { num: '#2', accidental: true },       // 3 -> #2
  { num: '3', accidental: false },       // 4 -> 3
  { num: '4', accidental: false },       // 5 -> 4
  { num: '#4', accidental: true },       // 6 -> #4
  { num: '5', accidental: false },       // 7 -> 5
  { num: '#5', accidental: true },       // 8 -> #5
  { num: '6', accidental: false },       // 9 -> 6
  { num: '#6', accidental: true },       // 10 -> #6
  { num: '7', accidental: false },       // 11 -> 7
]

/**
 * 将 MusicXML 的调号 fifths (-7 ~ +7) 转换为对应大调主音相对 C 的半音偏移 (0 ~ 11)
 */
export function fifthsToKeyRootSemitone(fifths = 0): number {
  return (((fifths * 7) % 12) + 12) % 12
}

/**
 * 将调号 fifths 转换为可读调名 (如 0 -> "C大调", 1 -> "G大调", -1 -> "F大调")
 */
export function fifthsToKeyLabel(fifths = 0): string {
  const keyMap: Record<number, string> = {
    [-7]: 'Cb大调',
    [-6]: 'Gb大调',
    [-5]: 'Db大调',
    [-4]: 'Ab大调',
    [-3]: 'Eb大调',
    [-2]: 'Bb大调',
    [-1]: 'F大调',
    [0]: 'C大调',
    [1]: 'G大调',
    [2]: 'D大调',
    [3]: 'A大调',
    [4]: 'E大调',
    [5]: 'B大调',
    [6]: 'F#大调',
    [7]: 'C#大调',
  }
  return keyMap[fifths] || 'C大调'
}

/**
 * 将赫兹频率 (Hz) 转换为标准的 PitchInfo 详情信息
 * @param freq 当前探测的有效音频频率 (Hz)
 * @param keyFifths 可选调号升降号数量（默认 0 为 C 大调）
 */
export function frequencyToPitchInfo(freq: number, keyFifths = 0): PitchInfo | null {
  if (freq < 20 || freq > 5000 || isNaN(freq)) {
    return null
  }

  // 基础计算公式：MIDI = 69 + 12 * log2(freq / 440)
  const exactMidi = 69 + 12 * Math.log2(freq / 440)
  const midiNote = Math.round(exactMidi)

  // 计算音分差 (Cents Error): 1 个半音 = 100 cents
  const cents = Math.round((exactMidi - midiNote) * 100)

  const noteName = midiToNoteName(midiNote)
  const jianpuObj = midiToJianpu(midiNote, keyFifths)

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
 * 将科学音高名转换为 MIDI 编号 (支持升降及重升/重降，如 C4 -> 60, F##4 -> 67, Bbb3 -> 57)
 */
export function noteNameToMidi(noteName: string): number {
  const match = noteName.match(/^([A-G])(##|bb|#|b|x)?(-?\d+)$/i)
  if (!match) return 60
  const step = match[1].toUpperCase()
  const accidental = (match[2] || '').toLowerCase()
  const octave = parseInt(match[3], 10)
  const baseIndex: Record<string, number> = {
    'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11
  }
  let index = baseIndex[step] ?? 0
  if (accidental === '#') index += 1
  else if (accidental === '##' || accidental === 'x') index += 2
  else if (accidental === 'b') index -= 1
  else if (accidental === 'bb') index -= 2
  return (octave + 1) * 12 + index
}

/**
 * 将 MIDI 编号转换为标准赫兹频率
 */
export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

/**
 * 把 MIDI 音高转换为简谱信息
 * @param midi MIDI 音号
 * @param keyFifths 乐谱调号 fifths（默认 0 即 C 大调，此时 C4 = 中音 1；非 0 时按对应首调主音推算）
 */
export function midiToJianpu(midi: number, keyFifths = 0): {
  num: string
  octaveDots: number
  isAccidental: boolean
  formattedText: string
} {
  const rootSemitone = fifthsToKeyRootSemitone(keyFifths)
  // 以第 4 八度中的主音作为中音 1 的基准 MIDI (如 C4=60, G4=67, F4=65)
  const baseRootMidi = 60 + rootSemitone
  const relativeSemitone = midi - baseRootMidi
  const octaveDots = Math.floor(relativeSemitone / 12)
  const normalized = ((relativeSemitone % 12) + 12) % 12

  const mapped = SCALE_JIANPU_MAP[normalized]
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
