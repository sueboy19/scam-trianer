<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { api } from '../lib/api';

const router = useRouter();

interface MistakeRow {
  scenario_id: string;
  step_index: number;
  title: string;
  icon: string;
  scam_type: string;
  category: string;
  total_count: number;
  wrong_count: number;
  wrong_rate: number;
}
interface Overview {
  scenarioCount: number;
  attemptCount: number;
  responseCount: number;
  avgScore: number;
}

const mistakes = ref<MistakeRow[]>([]);
const overview = ref<Overview | null>(null);
const loading = ref(true);
const failed = ref(false);
const filter = ref<string>('');

const categories = [
  { id: '', label: '全部' },
  { id: 'sms_call', label: '簡訊/電話' },
  { id: 'crypto_emerging', label: '加密/新興' },
  { id: 'social_media', label: '社群' },
];

const filtered = computed(() => {
  if (!filter.value) return mistakes.value;
  return mistakes.value.filter((m) => m.category === filter.value);
});

onMounted(load);

async function load() {
  failed.value = false;
  loading.value = true;
  try {
    const [mistakesData, overviewData] = await Promise.all([
      api.get<{ mistakes: MistakeRow[] }>(`/api/stats/common-mistakes?limit=20${filter.value ? '&category=' + filter.value : ''}`),
      api.get<{ overview: Overview }>('/api/stats/overview'),
    ]);
    mistakes.value = mistakesData.mistakes;
    overview.value = overviewData.overview;
  } catch {
    failed.value = true;
  } finally {
    loading.value = false;
  }
}

async function setFilter(c: string) {
  filter.value = c;
  await load();
}
</script>

<template>
  <div class="page-narrow">
    <h1 class="page-heading">最常出錯的情境</h1>
    <p class="page-intro mt-2 mb-5">查看大家容易做錯的選擇，再挑一個情境練習。</p>

    <!-- 總覽 -->
    <div v-if="overview" class="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
      <div class="card p-3 text-center">
        <div class="text-xl font-bold text-slate-700">{{ overview.scenarioCount }}</div>
        <div class="text-sm text-slate-600">情境數</div>
      </div>
      <div class="card p-3 text-center">
        <div class="text-xl font-bold text-slate-700">{{ overview.attemptCount }}</div>
        <div class="text-sm text-slate-600">總測驗</div>
      </div>
      <div class="card p-3 text-center">
        <div class="text-xl font-bold text-slate-700">{{ overview.responseCount }}</div>
        <div class="text-sm text-slate-600">總作答</div>
      </div>
      <div class="card p-3 text-center">
        <div class="text-xl font-bold text-slate-700">{{ overview.avgScore }}</div>
        <div class="text-sm text-slate-600">平均分</div>
      </div>
    </div>

    <!-- 類別篩選 -->
    <div class="flex flex-wrap gap-2 mb-4" role="group" aria-label="依情境類別篩選">
      <button
        v-for="c in categories"
        :key="c.id"
        type="button"
        class="btn-ghost text-sm !rounded-full"
        :class="{ '!bg-slate-800 !text-white': filter === c.id }"
        :aria-pressed="filter === c.id"
        :disabled="loading"
        @click="setFilter(c.id)"
      >
        {{ c.label }}
      </button>
    </div>

    <div v-if="loading" class="status-card" role="status">正在載入統計…</div>
    <div v-else-if="failed" class="card status-card" role="status">
      <p>目前無法載入統計。</p>
      <button type="button" class="btn-ghost mt-3" @click="load">重新載入</button>
    </div>

    <div v-else-if="!filtered.length" class="card p-8 text-center text-slate-500">
      目前還沒有足夠的作答資料來產生排行榜。<br />
      多練習幾個情境，資料累積後這裡就會顯示最容易出錯的題目！
    </div>

    <div v-else class="space-y-2">
      <div
        v-for="(m, i) in filtered"
        :key="`${m.scenario_id}-${m.step_index}`"
        class="card p-4 flex items-center gap-4"
      >
        <div class="flex-none w-7 text-center">
          <div class="text-lg font-bold" :class="i < 3 ? 'text-brand-600' : 'text-slate-300'">{{ i + 1 }}</div>
        </div>
        <span class="text-3xl flex-none">{{ m.icon }}</span>
        <div class="flex-1 min-w-0">
          <div class="font-semibold break-words">{{ m.title }}</div>
          <div class="text-xs text-slate-600">第 {{ m.step_index + 1 }} 題 · {{ m.scam_type }}</div>
        </div>
        <div class="text-right flex-none">
          <div class="text-lg font-bold text-red-500">{{ m.wrong_rate }}%</div>
          <div class="text-xs text-slate-400">{{ m.wrong_count }}/{{ m.total_count }} 錯</div>
        </div>
        <button class="btn-ghost !py-1.5 !px-3 text-xs flex-none" @click="router.push(`/quiz/${m.scenario_id}`)">
          挑戰
        </button>
      </div>
    </div>
  </div>
</template>
