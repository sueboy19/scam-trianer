<script setup lang="ts">
import { computed } from 'vue';
import type { Choice } from '../lib/api';

const props = defineProps<{ choice: Choice; index: number; revealed: boolean; selected: boolean }>();
const emit = defineEmits<{ choose: [index: number] }>();
const state = computed(() => {
  if (!props.revealed) return 'idle';
  if (props.choice.correct) return 'correct';
  return props.selected ? 'wrong' : 'other';
});
</script>

<template>
  <button type="button" class="choice" :class="state" :disabled="revealed" @click="emit('choose', index)">
    <span class="choice-mark" aria-hidden="true">{{ state === 'correct' ? '✓' : state === 'wrong' ? '×' : String.fromCharCode(65 + index) }}</span>
    <span>
      {{ choice.text }}
      <small v-if="state === 'correct'">合宜做法<span v-if="selected"> · 你的選擇</span></small>
      <small v-else-if="selected">你的選擇</small>
    </span>
  </button>
</template>

<style scoped>
.choice { width: 100%; padding: .75rem; min-height: 48px; border: 1px solid #dce1eb; border-radius: .8rem; display: flex; gap: .65rem; text-align: left; font-size: .95rem; line-height: 1.6; background: #fff; color: #242c3e; transition: background .2s, border-color .2s; }
.idle:hover { border-color: #93a6cd; background: #f0f4fc; }
.choice-mark { width: 1.6rem; height: 1.6rem; flex: none; display: grid; place-items: center; border-radius: .45rem; background: #eef0f7; color: #42516c; font-size: .8rem; font-weight: 800; }
.correct { border-color: #8fc8b3; background: #e9f6f0; }
.correct .choice-mark { background: #c9e8d9; color: #275f4d; }
.wrong { border-color: #e5a89e; background: #fff0eb; }
.wrong .choice-mark { background: #f5d6cd; color: #832f22; }
.other { background: #f7f8fa; }
small { display: block; font-size: .8rem; font-weight: 700; }
</style>
