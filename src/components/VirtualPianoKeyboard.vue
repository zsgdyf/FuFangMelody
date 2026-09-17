<script setup lang="ts">
import { computed } from 'vue'
import { midiToNoteName, midiToFreq, isPitchMatch } from '../utils/musicTheory'
import { playPianoNote } from '../utils/audioPlayer'
import type { ScoreNoteItem } from '../utils/sampleScores'

const props = defineProps<{
  targetNote: ScoreNoteItem | null
  currentDetectedMidi: number | null
}>()

const emit = defineEmits<{
  (e: 'play-key', midi: number): void
}>()

// 生成 C3 (48) 至 C6 (84) 共 37 键黑白键列表，并精确统计每个黑键左侧累计的白键数
const pianoKeys = computed(() => {
  const keys = []
  let whiteKeysAccumulated = 0

  for (let midi = 48; midi <= 84; midi++) {
    const noteName = midiToNoteName(midi)
    const isBlack = noteName.includes('#')

    if (!isBlack) {
      whiteKeysAccumulated++
      keys.push({
        midi,
        noteName,
        isBlack,
        whiteKeysBefore: whiteKeysAccumulated,
        freq: Math.round(midiToFreq(midi))
      })
    } else {
      // 黑键位于其前一个白键的右边缘接缝处，左侧累计有 whiteKeysAccumulated 个白键
      keys.push({
        midi,
        noteName,
        isBlack,
        whiteKeysBefore: whiteKeysAccumulated,
        freq: Math.round(midiToFreq(midi))
      })
    }
  }
  return keys
})

// 为每个黑键精准设定居中于相邻两白键接缝的样式（自适应 CSS 变量）
function getBlackKeyStyle(whiteKeysBefore: number) {
  return {
    left: `calc(var(--white-key-width) * ${whiteKeysBefore} - (var(--black-key-width) / 2))`
  }
}

function playSound(midi: number) {
  emit('play-key', midi)
  playPianoNote(midi)
}
</script>

<template>
  <div class="glass-panel">
    <!-- 顶栏标题与对焦键图例 -->
    <div class="panel-header">
      <div class="panel-title-area">
        <div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">
          <span class="badge badge-green">双轨琴键追踪</span>
          <h2>互动虚拟 88 琴键对标台 (C3 - C6)</h2>
        </div>
      </div>

      <div style="display: flex; align-items: center; gap: 16px; font-size: 0.8rem; flex-wrap: wrap;">
        <div style="display: flex; align-items: center; gap: 6px;">
          <span style="width: 12px; height: 12px; border-radius: 50%; background: #06b6d4; display: inline-block; box-shadow: 0 0 10px #06b6d4;"></span>
          <span style="color: #cbd5e1;">乐谱当前目标键</span>
        </div>
        <div style="display: flex; align-items: center; gap: 6px;">
          <span style="width: 12px; height: 12px; border-radius: 50%; background: #10b981; display: inline-block; box-shadow: 0 0 10px #10b981;"></span>
          <span style="color: #cbd5e1;">麦克风探测触发键</span>
        </div>
      </div>
    </div>

    <!-- 琴键舞台渲染器 (使用水平轨道滚动布局，在手机/PC皆呈现整齐琴键) -->
    <div class="piano-keyboard-wrapper">
      <div class="piano-keys-track">
        <!-- 渲染白键排队 -->
        <template v-for="key in pianoKeys" :key="key.midi">
          <div
            v-if="!key.isBlack"
            @mousedown="playSound(key.midi)"
            @touchstart.passive="playSound(key.midi)"
            class="white-key"
            :class="{
              'is-target': isPitchMatch(targetNote?.midi || -1, key.midi, true),
              'is-detected': currentDetectedMidi === key.midi
            }"
          >
            <!-- 目标键指示器小圆点 -->
            <div
              v-if="isPitchMatch(targetNote?.midi || -1, key.midi, true)"
              style="width: 12px; height: 12px; border-radius: 50%; background: #0891b2; margin-bottom: 6px; box-shadow: 0 0 8px #0891b2;"
            ></div>

            <!-- 实拍击中响应小点 -->
            <div
              v-if="currentDetectedMidi === key.midi"
              style="width: 12px; height: 12px; border-radius: 50%; background: #10b981; margin-bottom: 6px; box-shadow: 0 0 10px #10b981;"
            ></div>

            <span class="white-key-label font-mono">{{ key.noteName }}</span>
          </div>
        </template>

        <!-- 黑键漂浮层绝对坐标层叠显示 -->
        <div class="black-keys-layer">
          <template v-for="key in pianoKeys" :key="key.midi">
            <div
              v-if="key.isBlack"
              @mousedown.stop="playSound(key.midi)"
              @touchstart.stop.passive="playSound(key.midi)"
              class="black-key"
              :class="{
                'is-target': isPitchMatch(targetNote?.midi || -1, key.midi, true),
                'is-detected': currentDetectedMidi === key.midi
              }"
              :style="getBlackKeyStyle(key.whiteKeysBefore)"
            >
              <span class="black-key-label font-mono">{{ key.noteName }}</span>
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>
