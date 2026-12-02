<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { api, type ScenarioSummary } from '../lib/api';
import { categoryMeta } from '../lib/categories';
import ScenarioLink from '../components/ScenarioLink.vue';

const route = useRoute();
const category = String(route.params.category);
const meta = categoryMeta(category);
const scenarios = ref<ScenarioSummary[]>([]);
const loading = ref(true);
const failed = ref(false);

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    const data = await api.get<{ scenarios: ScenarioSummary[] }>(`/api/scenarios?category=${encodeURIComponent(category)}`);
    scenarios.value = data.scenarios;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="page-narrow">
    <RouterLink to="/" class="back-link"><span class="chevron chevron-back" aria-hidden="true"></span> 所有類別</RouterLink>

    <header class="category-header card" :class="`tone-${meta?.tone}`">
      <span v-if="meta" class="category-symbol" aria-hidden="true">{{ meta.icon }}</span>
      <div>
        <h1 class="page-heading">{{ meta?.label ?? '情境演練' }}</h1>
        <p v-if="meta" class="page-intro mt-2">{{ meta.description }}</p>
      </div>
    </header>

    <div v-if="loading" class="status-card" role="status">正在載入情境…</div>
    <div v-else-if="failed" class="card status-card" role="status">
      <p>目前無法載入情境。</p>
      <button type="button" class="btn-ghost mt-3" @click="load">重新載入</button>
    </div>
    <div v-else-if="!scenarios.length" class="card status-card">這個類別目前沒有情境可練習。</div>
    <section v-else aria-labelledby="category-scenarios" class="mt-6">
      <h2 id="category-scenarios" class="text-lg font-bold mb-3">{{ scenarios.length }} 個情境</h2>
      <div class="grid gap-3">
        <ScenarioLink v-for="scenario in scenarios" :key="scenario.id" :scenario="scenario" />
      </div>
    </section>
  </div>
</template>

<style scoped>
.category-header { display: flex; align-items: center; gap: 1rem; padding: clamp(1.2rem, 4vw, 2rem); margin-bottom: 1.25rem; }
.category-symbol { color: var(--tile-ink); }
</style>
