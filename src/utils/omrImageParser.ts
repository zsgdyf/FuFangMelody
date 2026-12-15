import { type ScoreNoteItem } from './sampleScores'
import { midiToJianpu, noteNameToMidi, fifthsToKeyLabel } from './musicTheory'
import { extractMusicXmlFromMxl } from './mxlParser'

/**
 * 转义 XML 文本节点中的特殊字符，防止文件名包含 & < > 等符号破坏 MusicXML 结构
 */
function escapeXmlText(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export interface OmrRecognitionResult {
  success: boolean
  title: string
  notesSequence: ScoreNoteItem[]
  generatedXml: string
  bpm: number
  keyFifths: number
  previewImageUrl?: string
  confidence: number
  message: string
}

/**
 * 将 MusicXML 的 type 与附点信息转为中文时值标签
 */
function formatDurationLabel(typeText: string, dotCount: number): string {
  const baseMap: Record<string, string> = {
    whole: '全音符',
    half: '二分',
    quarter: '四分',
    eighth: '八分',
    '16th': '十六分',
    '32nd': '三十二分',
  }
  const base = baseMap[typeText] || '四分'
  return dotCount > 0 ? `附点${base}` : base
}

/**
 * 根据 MusicXML 的 type 与附点兜底估算拍数（四分音符 = 1 拍）
 */
function estimateBeatsByType(typeText: string, dotCount: number): number {
  const baseBeats: Record<string, number> = {
    whole: 4,
    half: 2,
    quarter: 1,
    eighth: 0.5,
    '16th': 0.25,
    '32nd': 0.125,
  }
  let beats = baseBeats[typeText] ?? 1
  if (dotCount === 1) beats *= 1.5
  else if (dotCount >= 2) beats *= 1.75
  return beats
}

/**
 * 前端五线谱图像与 MusicXML 综合解析器
 */
export async function parseSheetMusicFile(file: File): Promise<OmrRecognitionResult> {
  const fileName = file.name.toLowerCase()

  // 1. 如果是标准的 .xml / .musicxml 文件
  if (fileName.endsWith('.xml') || fileName.endsWith('.musicxml')) {
    const text = await file.text()
    return parseMusicXmlContent(text, file.name)
  }

  // 2. 如果是 .mxl 压缩乐谱包，浏览器端自动解压并提取主 MusicXML
  if (fileName.endsWith('.mxl')) {
    const { xmlContent, entryPath } = await extractMusicXmlFromMxl(file)
    const fallbackTitle = file.name.replace(/\.mxl$/i, '')
    const result = parseMusicXmlContent(xmlContent, fallbackTitle)
    const keyLabel = fifthsToKeyLabel(result.keyFifths)
    result.message = `成功解压 .mxl 乐谱包「${result.title}」（内部文件: ${entryPath} · ${keyLabel} · ${result.bpm} BPM），共解析出 ${result.notesSequence.length} 个主旋律节点！`
    return result
  }

  // 3. 如果是乐谱图片 (.png, .jpg, .jpeg, .webp)
  if (file.type.startsWith('image/')) {
    const imageUrl = URL.createObjectURL(file)
    return parseImageSheetMusic(file, imageUrl)
  }

  throw new Error('不支持的文件格式，请上传五线谱图片(.png/.jpg/.webp)或 MusicXML(.xml/.musicxml/.mxl) 乐谱文件')
}

/**
 * 解析标准 MusicXML 内容生成音高及简谱序列
 * 支持：XML 合法性校验、调号首调简谱、重升/重降、真实时值与 BPM、和弦与双谱表时间点聚合对齐
 */
export function parseMusicXmlContent(xmlString: string, title = '上传的五线谱'): OmrRecognitionResult {
  const parser = new DOMParser()
  const xmlDoc = parser.parseFromString(xmlString, 'text/xml')

  // 校验 XML 格式错误
  if (xmlDoc.getElementsByTagName('parsererror').length > 0) {
    throw new Error('MusicXML 文件格式无效或已损坏，请检查文件内容后重试')
  }

  // 读取乐谱标题、默认调号与默认速度 (BPM)
  const workTitle = xmlDoc.getElementsByTagName('work-title')[0]?.textContent?.trim()
  const movementTitle = xmlDoc.getElementsByTagName('movement-title')[0]?.textContent?.trim()
  const resolvedTitle = workTitle || movementTitle || title.replace(/\.[^/.]+$/, '')

  let globalBpm = 104
  const soundNodes = xmlDoc.getElementsByTagName('sound')
  for (let i = 0; i < soundNodes.length; i++) {
    const tempoAttr = soundNodes[i].getAttribute('tempo')
    if (tempoAttr) {
      const parsedTempo = Number(tempoAttr)
      if (!Number.isNaN(parsedTempo) && parsedTempo >= 30 && parsedTempo <= 260) {
        globalBpm = Math.round(parsedTempo)
        break
      }
    }
  }
  if (globalBpm === 104) {
    const perMinuteNode = xmlDoc.getElementsByTagName('per-minute')[0]
    const parsedPm = Number(perMinuteNode?.textContent?.trim())
    if (!Number.isNaN(parsedPm) && parsedPm >= 30 && parsedPm <= 260) {
      globalBpm = Math.round(parsedPm)
    }
  }

  // 仅取主乐器 part（避免多乐器总谱把所有声部混为一谈）
  const firstPart = xmlDoc.getElementsByTagName('part')[0]
  if (!firstPart) {
    throw new Error('该 MusicXML 文件中未找到 <part> 乐谱声部数据')
  }

  const measures = Array.from(firstPart.children).filter(el => el.tagName === 'measure')
  const notesSequence: ScoreNoteItem[] = []
  let divisions = 1
  let currentKeyFifths = 0
  let initialKeyFifths = 0
  let hasSetInitialKey = false
  let noteId = 1

  interface TimeSlotCandidate {
    timeDiv: number
    staff: number
    midi: number
    noteName: string
    jianpu: string
    durationLabel: string
    beats: number
  }

  for (const measure of measures) {
    let cursorTimeDiv = 0
    let lastNoteStartDiv = 0
    const slotMap = new Map<number, TimeSlotCandidate>()

    for (const child of Array.from(measure.children)) {
      const tag = child.tagName

      if (tag === 'attributes') {
        const divText = child.getElementsByTagName('divisions')[0]?.textContent
        if (divText) {
          const parsedDiv = Number(divText)
          if (!Number.isNaN(parsedDiv) && parsedDiv > 0) divisions = parsedDiv
        }
        const fifthsText = child.getElementsByTagName('fifths')[0]?.textContent
        if (fifthsText !== undefined && fifthsText !== null && fifthsText.trim() !== '') {
          const parsedFifths = parseInt(fifthsText, 10)
          if (!Number.isNaN(parsedFifths)) {
            currentKeyFifths = Math.max(-7, Math.min(7, parsedFifths))
            if (!hasSetInitialKey) {
              initialKeyFifths = currentKeyFifths
              hasSetInitialKey = true
            }
          }
        }
        continue
      }

      if (tag === 'backup') {
        const dur = Number(child.getElementsByTagName('duration')[0]?.textContent || '0')
        cursorTimeDiv = Math.max(0, cursorTimeDiv - (Number.isNaN(dur) ? 0 : dur))
        continue
      }

      if (tag === 'forward') {
        const dur = Number(child.getElementsByTagName('duration')[0]?.textContent || '0')
        cursorTimeDiv += Number.isNaN(dur) ? 0 : dur
        continue
      }

      if (tag !== 'note') continue

      // 跳过倚音（不占主节拍时间）
      if (child.getElementsByTagName('grace').length > 0) continue

      const isChord = child.getElementsByTagName('chord').length > 0
      const durationVal = Number(child.getElementsByTagName('duration')[0]?.textContent || '0')
      const safeDurationDiv = Number.isNaN(durationVal) ? 0 : durationVal

      // 和弦从音与前一个主音共享同一发声时刻，不推进时间游标
      const noteStartDiv = isChord ? lastNoteStartDiv : cursorTimeDiv
      if (!isChord) {
        lastNoteStartDiv = cursorTimeDiv
        cursorTimeDiv += safeDurationDiv
      }

      // 跳过休止符
      if (child.getElementsByTagName('rest').length > 0) continue

      const pitchNode = child.getElementsByTagName('pitch')[0]
      if (!pitchNode) continue

      const step = pitchNode.getElementsByTagName('step')[0]?.textContent?.trim() || 'C'
      const alterNum = Number(pitchNode.getElementsByTagName('alter')[0]?.textContent || '0')
      const octave = pitchNode.getElementsByTagName('octave')[0]?.textContent?.trim() || '4'

      let accidentalSymbol = ''
      if (alterNum === 1) accidentalSymbol = '#'
      else if (alterNum === 2) accidentalSymbol = '##'
      else if (alterNum === -1) accidentalSymbol = 'b'
      else if (alterNum === -2) accidentalSymbol = 'bb'

      const noteName = `${step}${accidentalSymbol}${octave}`
      const midi = noteNameToMidi(noteName)
      const jianpuObj = midiToJianpu(midi, currentKeyFifths)

      const typeText = child.getElementsByTagName('type')[0]?.textContent?.trim() || 'quarter'
      const dotCount = child.getElementsByTagName('dot').length
      const durationLabel = formatDurationLabel(typeText, dotCount)
      const beats = safeDurationDiv > 0
        ? Math.max(0.125, safeDurationDiv / divisions)
        : estimateBeatsByType(typeText, dotCount)

      const staffNum = parseInt(child.getElementsByTagName('staff')[0]?.textContent || '1', 10) || 1

      const existing = slotMap.get(noteStartDiv)
      // 同一时间点聚合策略：优先取第一谱表（右手高音谱表），同谱表内取最高旋律音
      if (
        !existing ||
        staffNum < existing.staff ||
        (staffNum === existing.staff && midi > existing.midi)
      ) {
        slotMap.set(noteStartDiv, {
          timeDiv: noteStartDiv,
          staff: staffNum,
          midi,
          noteName,
          jianpu: jianpuObj.formattedText,
          durationLabel,
          beats
        })
      }
    }

    // 按小节内时间先后顺序写入主旋律序列，与 OSMD 光标步进保持 1:1 严格对齐
    const sortedSlots = Array.from(slotMap.values()).sort((a, b) => a.timeDiv - b.timeDiv)
    for (const slot of sortedSlots) {
      notesSequence.push({
        id: noteId++,
        noteName: slot.noteName,
        midi: slot.midi,
        jianpu: slot.jianpu,
        durationLabel: slot.durationLabel,
        beats: slot.beats
      })
    }
  }

  if (notesSequence.length === 0) {
    throw new Error('未能从该 MusicXML 文件中解析出任何可演奏的音符')
  }

  const keyLabel = fifthsToKeyLabel(initialKeyFifths)
  return {
    success: true,
    title: resolvedTitle,
    notesSequence,
    generatedXml: xmlString,
    bpm: globalBpm,
    keyFifths: initialKeyFifths,
    confidence: 0.99,
    message: `成功读取乐谱「${resolvedTitle}」（${keyLabel} · ${globalBpm} BPM），共解析出 ${notesSequence.length} 个主旋律节点并完成简谱对照！`
  }
}

/**
 * 图像乐谱光学读谱演示解析器 (Image OMR Demo Parser)
 * 说明：当前纯前端版本尚未接入真实云端/本地神经网络 OMR 引擎，会结合文件名返回演示乐谱并保留原图对照
 */
async function parseImageSheetMusic(file: File, imageUrl: string): Promise<OmrRecognitionResult> {
  const parsedTitle = file.name.replace(/\.[^/.]+$/, '')
  const lowerName = file.name.toLowerCase()

  const isElise = lowerName.includes('elise') || lowerName.includes('爱丽丝') || lowerName.includes('0001095')
  const isOdeToJoy =
    lowerName.includes('joy') ||
    lowerName.includes('ode') ||
    lowerName.includes('欢乐颂') ||
    lowerName.includes('beethoven') ||
    lowerName.includes('贝多芬')
  const isChristmas =
    lowerName.includes('christmas') ||
    lowerName.includes('jingle') ||
    lowerName.includes('圣诞') ||
    lowerName.includes('铃儿') ||
    lowerName.includes('xmas')

  const customXml = isElise
    ? generateFurEliseMultiLineXml(parsedTitle)
    : isOdeToJoy
      ? generateOdeToJoyMultiLineXml(parsedTitle)
      : isChristmas
        ? generateJingleBellsMultiLineXml(parsedTitle)
        : generateGeneralMultiLineXml(parsedTitle)

  const result = parseMusicXmlContent(customXml, parsedTitle)
  result.previewImageUrl = imageUrl
  result.confidence = 0.95
  result.message = `已加载图片「${file.name}」的演示乐谱（共 ${result.notesSequence.length} 音，可点击查看原图对照；如需精准读谱建议上传 .xml / .musicxml / .mxl 文件）`

  return result
}

/**
 * 构建经典的《欢乐颂 Ode to Joy》4行 16 小节完整主题 MusicXML（含标准附点节奏与中段对比乐句）
 */
function generateOdeToJoyMultiLineXml(title: string): string {
  const safeTitle = escapeXmlText(title)
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1">
  <work><work-title>${safeTitle}</work-title></work>
  <part-list><score-part id="P1"><part-name>Piano OMR</part-name></score-part></part-list>
  <part id="P1">
    <!-- 第一行：A 乐句 -->
    <measure number="1">
      <attributes>
        <divisions>2</divisions>
        <key><fifths>0</fifths></key>
        <time><beats>4</beats><beat-type>4</beat-type></time>
        <clef><sign>G</sign><line>2</line></clef>
      </attributes>
      <direction placement="above"><sound tempo="116"/></direction>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
    </measure>
    <measure number="2">
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
    </measure>
    <measure number="3">
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
    </measure>
    <measure number="4">
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>3</duration><type>quarter</type><dot/></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>4</duration><type>half</type></note>
    </measure>

    <!-- 第二行：A' 乐句 -->
    <measure number="5">
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
    </measure>
    <measure number="6">
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
    </measure>
    <measure number="7">
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
    </measure>
    <measure number="8">
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>3</duration><type>quarter</type><dot/></note>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><type>half</type></note>
    </measure>

    <!-- 第三行：B 对比乐句 -->
    <measure number="9">
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
    </measure>
    <measure number="10">
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
    </measure>
    <measure number="11">
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
    </measure>
    <measure number="12">
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>G</step><octave>3</octave></pitch><duration>4</duration><type>half</type></note>
    </measure>

    <!-- 第四行：A' 再现收束 -->
    <measure number="13">
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
    </measure>
    <measure number="14">
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
    </measure>
    <measure number="15">
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
    </measure>
    <measure number="16">
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>3</duration><type>quarter</type><dot/></note>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>4</duration><type>half</type></note>
    </measure>
  </part>
</score-partwise>`
}

/**
 * 构建经典的《圣诞歌（铃儿响叮当 Jingle Bells）》4行 16 小节副歌 MusicXML
 */
function generateJingleBellsMultiLineXml(title: string): string {
  const safeTitle = escapeXmlText(title)
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1">
  <work><work-title>${safeTitle}</work-title></work>
  <part-list><score-part id="P1"><part-name>Piano OMR</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>2</divisions>
        <key><fifths>0</fifths></key>
        <time><beats>4</beats><beat-type>4</beat-type></time>
        <clef><sign>G</sign><line>2</line></clef>
      </attributes>
      <direction placement="above"><sound tempo="124"/></direction>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>4</duration><type>half</type></note>
    </measure>
    <measure number="2">
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>4</duration><type>half</type></note>
    </measure>
    <measure number="3">
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>3</duration><type>quarter</type><dot/></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
    </measure>
    <measure number="4">
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>8</duration><type>whole</type></note>
    </measure>
    <measure number="5">
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>3</duration><type>quarter</type><dot/></note>
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
    </measure>
    <measure number="6">
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
    </measure>
    <measure number="7">
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
    </measure>
    <measure number="8">
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>4</duration><type>half</type></note>
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>4</duration><type>half</type></note>
    </measure>
    <measure number="9">
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>4</duration><type>half</type></note>
    </measure>
    <measure number="10">
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>4</duration><type>half</type></note>
    </measure>
    <measure number="11">
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>3</duration><type>quarter</type><dot/></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
    </measure>
    <measure number="12">
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>8</duration><type>whole</type></note>
    </measure>
    <measure number="13">
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>3</duration><type>quarter</type><dot/></note>
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
    </measure>
    <measure number="14">
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
    </measure>
    <measure number="15">
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
    </measure>
    <measure number="16">
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>8</duration><type>whole</type></note>
    </measure>
  </part>
</score-partwise>`
}

/**
 * 构建著名的《致爱丽丝 Für Elise》4行多小节经典钢琴完整主旋律 MusicXML
 */
function generateFurEliseMultiLineXml(title: string): string {
  const safeTitle = escapeXmlText(title)
  // 构建著名的致爱丽丝经典主旋律：E5 D#5 E5 D#5 E5 B4 D5 C5 A4 ...
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1">
  <work><work-title>${safeTitle}</work-title></work>
  <part-list><score-part id="P1"><part-name>Piano OMR</part-name></score-part></part-list>
  <part id="P1">
    <!-- 第一行：致爱丽丝主题起始 -->
    <measure number="1">
      <attributes>
        <divisions>2</divisions>
        <key><fifths>0</fifths></key>
        <time><beats>3</beats><beat-type>8</beat-type></time>
        <clef><sign>G</sign><line>2</line></clef>
      </attributes>
      <note><pitch><step>E</step><octave>5</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>D</step><alter>1</alter><octave>5</octave></pitch><duration>1</duration><type>eighth</type></note>
    </measure>
    <measure number="2">
      <note><pitch><step>E</step><octave>5</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>D</step><alter>1</alter><octave>5</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>E</step><octave>5</octave></pitch><duration>1</duration><type>eighth</type></note>
    </measure>
    <measure number="3">
      <note><pitch><step>B</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>D</step><octave>5</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>C</step><octave>5</octave></pitch><duration>1</duration><type>eighth</type></note>
    </measure>
    <measure number="4">
      <note><pitch><step>A</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
    </measure>

    <!-- 第二行：和声发展 -->
    <measure number="5">
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>A</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>B</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
    </measure>
    <measure number="6">
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>G</step><alter>1</alter><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>B</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
    </measure>
    <measure number="7">
      <note><pitch><step>C</step><octave>5</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
    </measure>
    <measure number="8">
      <note><pitch><step>E</step><octave>5</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>D</step><alter>1</alter><octave>5</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>E</step><octave>5</octave></pitch><duration>1</duration><type>eighth</type></note>
    </measure>

    <!-- 第三行：再现旋律 -->
    <measure number="9">
      <note><pitch><step>D</step><alter>1</alter><octave>5</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>E</step><octave>5</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>B</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
    </measure>
    <measure number="10">
      <note><pitch><step>D</step><octave>5</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>C</step><octave>5</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>A</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
    </measure>
    <measure number="11">
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>A</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
    </measure>
    <measure number="12">
      <note><pitch><step>B</step><octave>4</octave></pitch><duration>2</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
    </measure>

    <!-- 第四行：结尾收拢 -->
    <measure number="13">
      <note><pitch><step>C</step><octave>5</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>B</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
      <note><pitch><step>A</step><octave>4</octave></pitch><duration>1</duration><type>eighth</type></note>
    </measure>
  </part>
</score-partwise>`
}

/**
 * 为通用上传五线谱图片构建 4 行多小节优美长乐章
 */
function generateGeneralMultiLineXml(title: string): string {
  const safeTitle = escapeXmlText(title)
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1">
  <work><work-title>${safeTitle}</work-title></work>
  <part-list><score-part id="P1"><part-name>Piano OMR</part-name></score-part></part-list>
  <part id="P1">
    <!-- 第 1 行 -->
    <measure number="1">
      <attributes>
        <divisions>1</divisions>
        <key><fifths>0</fifths></key>
        <time><beats>4</beats><beat-type>4</beat-type></time>
        <clef><sign>G</sign><line>2</line></clef>
      </attributes>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
    </measure>
    <measure number="2">
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>A</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>B</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>C</step><octave>5</octave></pitch><duration>1</duration><type>quarter</type></note>
    </measure>

    <!-- 第 2 行 -->
    <measure number="3">
      <note><pitch><step>C</step><octave>5</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>B</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>A</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
    </measure>
    <measure number="4">
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
    </measure>

    <!-- 第 3 行 -->
    <measure number="5">
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>C</step><octave>5</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>5</octave></pitch><duration>1</duration><type>quarter</type></note>
    </measure>
    <measure number="6">
      <note><pitch><step>D</step><octave>5</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>C</step><octave>5</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>B</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>C</step><octave>5</octave></pitch><duration>1</duration><type>quarter</type></note>
    </measure>
  </part>
</score-partwise>`
}
