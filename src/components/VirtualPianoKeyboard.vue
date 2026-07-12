<script setup lang="ts">
import { computed } from 'vue'
import { midiToNoteName, midiToFreq, isPitchMatch } from '../utils/musicTheory'
import type { ScoreNoteItem } from '../utils/sampleScores'

const props = defineProps<{
  targetNote: ScoreNoteItem | null
  currentDetectedMidi: number | null
}>()

const emit = defineEmits<{
  (e: 'play-key', midi: number): void
}>()

// 生成 C3 (48) 至 C6 (84) 共 37 键黑白键列表
const pianoKeys = computed(() => {
  const keys = []
  for (let midi = 48; midi <= 84; midi++) {
    const noteName = midiToNoteName(midi)
    const isBlack = noteName.includes('#')
    keys.push({
      midi,
      noteName,
      isBlack,
      freq: Math.round(midiToFreq(midi))
    })
  }
  return keys
})

// 为每个黑键精准设定左边距 (以单个白键宽 44px 为基准，移动端自适应)
function getBlackKeyOffset(index: number): string {
  // index 代表这个按键在数组中的第几个
  return `${(index * 25.2)}px`
}

function playSound(midi: number) {
  emit('play-key', midi)

  try {
    const AudioCtxClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    const ctx = new AudioCtxClass()
    const now = ctx.currentTime
    const freq = midiToFreq(midi)

    const osc1 = ctx.createOscillator()
    const osc2 = ctx.createOscillator()
    const gain = ctx.createGain()

    osc1.type = 'triangle'
    osc1.frequency.setValueAtTime(freq, now)

    osc2.type = 'sine'
    osc2.frequency.setValueAtTime(freq * 2, now)

    gain.gain.setValueAtTime(0.38, now)
    gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2)

    osc1.connect(gain)
    osc2.connect(gain)
    gain.connect(ctx.destination)

    osc1.start(now)
    osc2.start(now)
    osc1.stop(now + 1.2)
    osc2.stop(now + 1.2)
  } catch (err) {
    console.warn('播放琴声异常:', err)
  }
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
          <template v-for="(key, idx) in pianoKeys" :key="key.midi">
            <div
              v-if="key.isBlack"
              @mousedown.stop="playSound(key.midi)"
              @touchstart.stop.passive="playSound(key.midi)"
              class="black-key"
              :class="{
                'is-target': isPitchMatch(targetNote?.midi || -1, key.midi, true),
                'is-detected': currentDetectedMidi === key.midi
              }"
              :style="{ left: getBlackKeyOffset(idx) }"
            >
              <span class="black-key-label font-mono">{{ key.noteName }}</span>
            </div>
          </template>
        </div>
      </div>
    </div>
  </div>
</template>
