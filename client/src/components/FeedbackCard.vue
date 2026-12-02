<script setup lang="ts">
import type { Choice } from '../lib/api';
defineProps<{ selectedChoice: Choice }>();
</script>

<template>
  <div class="feedback" :class="{ 'feedback--correct': selectedChoice.correct }">
    <h3>{{ selectedChoice.correct ? '你做對了' : '這個做法有風險' }}</h3>
    <p>{{ selectedChoice.explanation.replace(/^[✅❌⚠️\s]+/u, '') }}</p>
  </div>
</template>

<style scoped>
.feedback { padding: .95rem; border-radius: .85rem; border-left: 4px solid #b85c45; background: #fff0eb; color: #6f3025; }
.feedback--correct { border-color: #4c9d82; background: #e8f6ee; color: #255c49; }
h3 { font-weight: 800; }
p { margin-top: .35rem; line-height: 1.65; font-size: .95rem; }
</style>
