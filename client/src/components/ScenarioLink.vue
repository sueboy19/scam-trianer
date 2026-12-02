<script setup lang="ts">
import type { ScenarioSummary } from '../lib/api';
import { categoryMeta, difficultyLabel } from '../lib/categories';

defineProps<{ scenario: ScenarioSummary }>();
</script>

<template>
  <RouterLink :to="`/quiz/${scenario.id}`" class="card practice-card scenario-link">
    <span class="category-symbol" :class="`tone-${categoryMeta(scenario.category)?.tone}`" aria-hidden="true">{{ scenario.icon }}</span>
    <div class="scenario-content">
      <h3>{{ scenario.title }}</h3>
      <p>{{ scenario.description }}</p>
      <span class="difficulty">{{ difficultyLabel(scenario.difficulty) }}</span>
    </div>
    <span class="chevron" aria-hidden="true"></span>
  </RouterLink>
</template>

<style scoped>
.scenario-link { display: flex; align-items: flex-start; gap: .8rem; padding: 1rem; }
.scenario-content { flex: 1; min-width: 0; }
h3 { font-weight: 750; line-height: 1.45; }
p { margin-top: .3rem; color: var(--muted); font-size: .875rem; line-height: 1.55; }
.difficulty { display: inline-block; margin-top: .55rem; border-radius: .4rem; padding: .16rem .5rem; background: #eef0f7; color: #414b63; font-size: .8rem; font-weight: 600; }
.chevron { align-self: center; color: var(--muted); }
</style>
