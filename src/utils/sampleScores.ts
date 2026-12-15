/**
 * 经典钢琴名曲预置乐谱 (MusicXML 字符串及结构化序列数据)
 */

export interface ScoreNoteItem {
  id: number
  noteName: string      // 科学音名如 C4, E4
  midi: number          // MIDI 编号
  jianpu: string        // 简谱显示字如 "1", "3"
  durationLabel: string // 节奏简写如 "四分", "二分"
  beats: number         // 以四分音符为 1 拍的真实时值，用于节奏准确的示范连播
}

export interface PresetScore {
  id: string
  title: string
  composer: string
  difficulty: '新手' | '进阶' | '挑战'
  description: string
  bpm: number
  keyFifths: number
  notesSequence: ScoreNoteItem[]
  musicXml: string
}

// 1. 小星星旋律 (最适宜快速麦克风测试)
const TWINKLE_XML = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1">
  <work><work-title>Twinkle Twinkle Little Star</work-title></work>
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>1</divisions>
        <key><fifths>0</fifths></key>
        <time><beats>4</beats><beat-type>4</beat-type></time>
        <clef><sign>G</sign><line>2</line></clef>
      </attributes>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
    </measure>
    <measure number="2">
      <note><pitch><step>A</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>A</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>2</duration><type>half</type></note>
    </measure>
    <measure number="3">
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
    </measure>
    <measure number="4">
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>2</duration><type>half</type></note>
    </measure>
  </part>
</score-partwise>`

// 2. 欢乐颂完整主题旋律 (4行 16 小节，含标准附点节奏与中段对比乐句)
const ODE_TO_JOY_XML = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1">
  <work><work-title>Ode to Joy</work-title></work>
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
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

// 3. 圣诞歌（铃儿响叮当 Jingle Bells）完整副歌 16 小节旋律
const JINGLE_BELLS_XML = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1">
  <work><work-title>Jingle Bells</work-title></work>
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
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

/**
 * 构建 C 大调单音符条目辅助函数，确保预置乐谱序列与 MusicXML 严格对齐
 */
function buildCMajorNotes(
  specs: Array<[string, number, string, string, number]>
): ScoreNoteItem[] {
  return specs.map(([noteName, midi, jianpu, durationLabel, beats], idx) => ({
    id: idx + 1,
    noteName,
    midi,
    jianpu,
    durationLabel,
    beats,
  }))
}

const ODE_TO_JOY_NOTES: ScoreNoteItem[] = buildCMajorNotes([
  // 小节 1-4 (A 乐句)
  ['E4', 64, '3', '四分', 1], ['E4', 64, '3', '四分', 1], ['F4', 65, '4', '四分', 1], ['G4', 67, '5', '四分', 1],
  ['G4', 67, '5', '四分', 1], ['F4', 65, '4', '四分', 1], ['E4', 64, '3', '四分', 1], ['D4', 62, '2', '四分', 1],
  ['C4', 60, '1', '四分', 1], ['C4', 60, '1', '四分', 1], ['D4', 62, '2', '四分', 1], ['E4', 64, '3', '四分', 1],
  ['E4', 64, '3', '附点四分', 1.5], ['D4', 62, '2', '八分', 0.5], ['D4', 62, '2', '二分', 2],
  // 小节 5-8 (A' 乐句)
  ['E4', 64, '3', '四分', 1], ['E4', 64, '3', '四分', 1], ['F4', 65, '4', '四分', 1], ['G4', 67, '5', '四分', 1],
  ['G4', 67, '5', '四分', 1], ['F4', 65, '4', '四分', 1], ['E4', 64, '3', '四分', 1], ['D4', 62, '2', '四分', 1],
  ['C4', 60, '1', '四分', 1], ['C4', 60, '1', '四分', 1], ['D4', 62, '2', '四分', 1], ['E4', 64, '3', '四分', 1],
  ['D4', 62, '2', '附点四分', 1.5], ['C4', 60, '1', '八分', 0.5], ['C4', 60, '1', '二分', 2],
  // 小节 9-12 (B 对比乐句)
  ['D4', 62, '2', '四分', 1], ['D4', 62, '2', '四分', 1], ['E4', 64, '3', '四分', 1], ['C4', 60, '1', '四分', 1],
  ['D4', 62, '2', '四分', 1], ['E4', 64, '3', '八分', 0.5], ['F4', 65, '4', '八分', 0.5], ['E4', 64, '3', '四分', 1], ['C4', 60, '1', '四分', 1],
  ['D4', 62, '2', '四分', 1], ['E4', 64, '3', '八分', 0.5], ['F4', 65, '4', '八分', 0.5], ['E4', 64, '3', '四分', 1], ['D4', 62, '2', '四分', 1],
  ['C4', 60, '1', '四分', 1], ['D4', 62, '2', '四分', 1], ['G3', 55, '5̣', '二分', 2],
  // 小节 13-16 (A' 再现收束)
  ['E4', 64, '3', '四分', 1], ['E4', 64, '3', '四分', 1], ['F4', 65, '4', '四分', 1], ['G4', 67, '5', '四分', 1],
  ['G4', 67, '5', '四分', 1], ['F4', 65, '4', '四分', 1], ['E4', 64, '3', '四分', 1], ['D4', 62, '2', '四分', 1],
  ['C4', 60, '1', '四分', 1], ['C4', 60, '1', '四分', 1], ['D4', 62, '2', '四分', 1], ['E4', 64, '3', '四分', 1],
  ['D4', 62, '2', '附点四分', 1.5], ['C4', 60, '1', '八分', 0.5], ['C4', 60, '1', '二分', 2],
])

const JINGLE_BELLS_NOTES: ScoreNoteItem[] = buildCMajorNotes([
  // 小节 1-4
  ['E4', 64, '3', '四分', 1], ['E4', 64, '3', '四分', 1], ['E4', 64, '3', '二分', 2],
  ['E4', 64, '3', '四分', 1], ['E4', 64, '3', '四分', 1], ['E4', 64, '3', '二分', 2],
  ['E4', 64, '3', '四分', 1], ['G4', 67, '5', '四分', 1], ['C4', 60, '1', '附点四分', 1.5], ['D4', 62, '2', '八分', 0.5],
  ['E4', 64, '3', '全音符', 4],
  // 小节 5-8
  ['F4', 65, '4', '四分', 1], ['F4', 65, '4', '四分', 1], ['F4', 65, '4', '附点四分', 1.5], ['F4', 65, '4', '八分', 0.5],
  ['F4', 65, '4', '四分', 1], ['E4', 64, '3', '四分', 1], ['E4', 64, '3', '四分', 1], ['E4', 64, '3', '八分', 0.5], ['E4', 64, '3', '八分', 0.5],
  ['E4', 64, '3', '四分', 1], ['D4', 62, '2', '四分', 1], ['D4', 62, '2', '四分', 1], ['E4', 64, '3', '四分', 1],
  ['D4', 62, '2', '二分', 2], ['G4', 67, '5', '二分', 2],
  // 小节 9-12
  ['E4', 64, '3', '四分', 1], ['E4', 64, '3', '四分', 1], ['E4', 64, '3', '二分', 2],
  ['E4', 64, '3', '四分', 1], ['E4', 64, '3', '四分', 1], ['E4', 64, '3', '二分', 2],
  ['E4', 64, '3', '四分', 1], ['G4', 67, '5', '四分', 1], ['C4', 60, '1', '附点四分', 1.5], ['D4', 62, '2', '八分', 0.5],
  ['E4', 64, '3', '全音符', 4],
  // 小节 13-16
  ['F4', 65, '4', '四分', 1], ['F4', 65, '4', '四分', 1], ['F4', 65, '4', '附点四分', 1.5], ['F4', 65, '4', '八分', 0.5],
  ['F4', 65, '4', '四分', 1], ['E4', 64, '3', '四分', 1], ['E4', 64, '3', '四分', 1], ['E4', 64, '3', '八分', 0.5], ['E4', 64, '3', '八分', 0.5],
  ['G4', 67, '5', '四分', 1], ['G4', 67, '5', '四分', 1], ['F4', 65, '4', '四分', 1], ['D4', 62, '2', '四分', 1],
  ['C4', 60, '1', '全音符', 4],
])

export const PRESET_SCORES: PresetScore[] = [
  {
    id: 'twinkle',
    title: '《小星星》主题旋律',
    composer: '经典童谣 / 莫扎特变奏曲',
    difficulty: '新手',
    description: '最易上手读谱与音准测验的名曲旋律，完全涵盖自然音阶 CDEFG 基础音符。',
    bpm: 108,
    keyFifths: 0,
    musicXml: TWINKLE_XML,
    notesSequence: [
      { id: 1, noteName: 'C4', midi: 60, jianpu: '1', durationLabel: '四分', beats: 1 },
      { id: 2, noteName: 'C4', midi: 60, jianpu: '1', durationLabel: '四分', beats: 1 },
      { id: 3, noteName: 'G4', midi: 67, jianpu: '5', durationLabel: '四分', beats: 1 },
      { id: 4, noteName: 'G4', midi: 67, jianpu: '5', durationLabel: '四分', beats: 1 },
      { id: 5, noteName: 'A4', midi: 69, jianpu: '6', durationLabel: '四分', beats: 1 },
      { id: 6, noteName: 'A4', midi: 69, jianpu: '6', durationLabel: '四分', beats: 1 },
      { id: 7, noteName: 'G4', midi: 67, jianpu: '5', durationLabel: '二分', beats: 2 },
      { id: 8, noteName: 'F4', midi: 65, jianpu: '4', durationLabel: '四分', beats: 1 },
      { id: 9, noteName: 'F4', midi: 65, jianpu: '4', durationLabel: '四分', beats: 1 },
      { id: 10, noteName: 'E4', midi: 64, jianpu: '3', durationLabel: '四分', beats: 1 },
      { id: 11, noteName: 'E4', midi: 64, jianpu: '3', durationLabel: '四分', beats: 1 },
      { id: 12, noteName: 'D4', midi: 62, jianpu: '2', durationLabel: '四分', beats: 1 },
      { id: 13, noteName: 'D4', midi: 62, jianpu: '2', durationLabel: '四分', beats: 1 },
      { id: 14, noteName: 'C4', midi: 60, jianpu: '1', durationLabel: '二分', beats: 2 },
    ]
  },
  {
    id: 'ode_to_joy',
    title: '《欢乐颂》完整主题旋律',
    composer: '路德维希·范·贝多芬 (Beethoven)',
    difficulty: '进阶',
    description: '完整 16 小节交响曲经典主题，包含标准附点切分节奏与中段对比乐句，非常适合钢琴视奏与跟练。',
    bpm: 116,
    keyFifths: 0,
    musicXml: ODE_TO_JOY_XML,
    notesSequence: ODE_TO_JOY_NOTES
  },
  {
    id: 'jingle_bells',
    title: '《圣诞歌（铃儿响叮当）》',
    composer: '詹姆斯·罗德·皮尔庞特 (J. L. Pierpont)',
    difficulty: '新手',
    description: '欢快明朗的 16 小节经典圣诞副歌，涵盖全音符、二分、附点四分与八分音符节奏变化。',
    bpm: 124,
    keyFifths: 0,
    musicXml: JINGLE_BELLS_XML,
    notesSequence: JINGLE_BELLS_NOTES
  }
]
