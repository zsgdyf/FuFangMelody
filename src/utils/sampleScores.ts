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

// 2. 欢乐颂旋律
const ODE_TO_JOY_XML = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 3.1 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">
<score-partwise version="3.1">
  <work><work-title>Ode to Joy</work-title></work>
  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>
  <part id="P1">
    <measure number="1">
      <attributes>
        <divisions>1</divisions>
        <key><fifths>0</fifths></key>
        <time><beats>4</beats><beat-type>4</beat-type></time>
        <clef><sign>G</sign><line>2</line></clef>
      </attributes>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
    </measure>
    <measure number="2">
      <note><pitch><step>G</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>F</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
    </measure>
    <measure number="3">
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>1</duration><type>quarter</type></note>
    </measure>
    <measure number="4">
      <note><pitch><step>E</step><octave>4</octave></pitch><duration>2</duration><type>half</type></note>
      <note><pitch><step>D</step><octave>4</octave></pitch><duration>2</duration><type>half</type></note>
    </measure>
  </part>
</score-partwise>`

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
    title: '《欢乐颂》交响曲段落',
    composer: '路德维希·范·贝多芬 (Beethoven)',
    difficulty: '进阶',
    description: '充满力量感的进行曲旋律，阶梯式的级进音符是锻炼跟奏与钢琴视奏的绝佳作品。',
    bpm: 112,
    keyFifths: 0,
    musicXml: ODE_TO_JOY_XML,
    notesSequence: [
      { id: 1, noteName: 'E4', midi: 64, jianpu: '3', durationLabel: '四分', beats: 1 },
      { id: 2, noteName: 'E4', midi: 64, jianpu: '3', durationLabel: '四分', beats: 1 },
      { id: 3, noteName: 'F4', midi: 65, jianpu: '4', durationLabel: '四分', beats: 1 },
      { id: 4, noteName: 'G4', midi: 67, jianpu: '5', durationLabel: '四分', beats: 1 },
      { id: 5, noteName: 'G4', midi: 67, jianpu: '5', durationLabel: '四分', beats: 1 },
      { id: 6, noteName: 'F4', midi: 65, jianpu: '4', durationLabel: '四分', beats: 1 },
      { id: 7, noteName: 'E4', midi: 64, jianpu: '3', durationLabel: '四分', beats: 1 },
      { id: 8, noteName: 'D4', midi: 62, jianpu: '2', durationLabel: '四分', beats: 1 },
      { id: 9, noteName: 'C4', midi: 60, jianpu: '1', durationLabel: '四分', beats: 1 },
      { id: 10, noteName: 'C4', midi: 60, jianpu: '1', durationLabel: '四分', beats: 1 },
      { id: 11, noteName: 'D4', midi: 62, jianpu: '2', durationLabel: '四分', beats: 1 },
      { id: 12, noteName: 'E4', midi: 64, jianpu: '3', durationLabel: '四分', beats: 1 },
      { id: 13, noteName: 'E4', midi: 64, jianpu: '3', durationLabel: '二分', beats: 2 },
      { id: 14, noteName: 'D4', midi: 62, jianpu: '2', durationLabel: '二分', beats: 2 },
    ]
  }
]
