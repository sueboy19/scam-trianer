<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { api, type AttemptDetail } from '../lib/api';
import { useUserStore } from '../stores/user';
import FeedbackCard from '../components/FeedbackCard.vue';

const route = useRoute();
const user = useUserStore();
const attemptId = String(route.params.attemptId);
const isLocal = route.query.local === '1';
const localReview = isLocal ? window.history.state?.review as AttemptDetail['review'] | undefined : undefined;
const detail = ref<AttemptDetail | null>(null);
const loading = ref(!isLocal);
const error = ref('');

const title = computed(() => detail.value?.scenario.title ?? String(route.query.title || '情境演練'));
const scenarioId = computed(() => detail.value?.scenario.id ?? String(route.query.scenario || ''));
const score = computed(() => detail.value?.attempt.score ?? Number(route.query.score || 0));
const total = computed(() => detail.value?.attempt.totalSteps ?? Number(route.query.total || 0));
const correct = computed(() => detail.value?.attempt.correctSteps ?? Number(route.query.correct || 0));
const review = computed(() => detail.value?.review ?? localReview ?? []);

async function load() {
  loading.value = true;
  error.value = '';
  try {
    detail.value = await api.get<AttemptDetail>(`/api/attempts/${encodeURIComponent(attemptId)}`);
  } catch (e) {
    error.value = (e as Error).message || '載入失敗';
  } finally {
    loading.value = false;
  }
}

onMounted(() => {
  if (!isLocal) load();
});
</script>

<template>
  <div class="page-narrow result-page">
    <div v-if="loading" class="status-card" role="status">正在載入結果…</div>
    <div v-else-if="error" class="card status-card" role="status">
      <p>{{ error }}</p>
      <div class="mt-4 flex flex-wrap justify-center gap-2">
        <RouterLink to="/" class="btn-ghost">返回首頁</RouterLink>
        <button type="button" class="btn-primary" @click="load">重新載入</button>
      </div>
    </div>

    <template v-else>
      <header class="result-summary">
        <div class="result-copy">
          <p>演練完成</p>
          <h1 class="page-heading">{{ title }}</h1>
          <p class="answer-count">答對 {{ correct }} / {{ total }} 題</p>
        </div>
        <div class="score">
          <strong>{{ score }}</strong>
          <span>分 / 100</span>
        </div>
      </header>

      <section v-if="review.length" class="review" aria-labelledby="review-title">
        <h2 id="review-title">逐題回顧</h2>
        <p class="page-intro">展開題目，複習你當時的選擇和合宜的做法。</p>
        <div class="grid gap-3 mt-4">
          <details v-for="(step, index) in review" :key="step.stepIndex" class="card review-item">
            <summary>
              <span>第 {{ index + 1 }} 題</span>
              <span class="review-status" :class="step.isCorrect ? 'is-correct' : 'has-risk'">{{ step.selectedIndex === null ? '未作答' : step.isCorrect ? '答對' : '可再練習' }}</span>
            </summary>
            <div class="review-body">
              <p>{{ step.scenario }}</p>
              <p v-if="step.dialogue" class="review-dialogue">{{ step.dialogue.replace(/\\n/g, '\n') }}</p>
              <ul class="review-choices">
                <li v-for="(choice, choiceIndex) in step.choices" :key="choiceIndex" :class="{ 'is-correct': choice.correct }">
                  <small v-if="choice.correct || choiceIndex === step.selectedIndex">
                    {{ choice.correct ? '合宜做法' : '' }}{{ choice.correct && choiceIndex === step.selectedIndex ? ' · ' : '' }}{{ choiceIndex === step.selectedIndex ? '你的選擇' : '' }}
                  </small>
                  {{ choice.text }}
                </li>
              </ul>
              <FeedbackCard v-if="step.selectedIndex !== null && step.choices[step.selectedIndex]" :selected-choice="step.choices[step.selectedIndex]" />
            </div>
          </details>
        </div>
      </section>

      <div class="result-actions">
        <RouterLink v-if="scenarioId" :to="`/quiz/${scenarioId}`" class="btn-ghost">再練一次</RouterLink>
        <RouterLink to="/" class="btn-primary">挑選下一個情境</RouterLink>
      </div>
      <p v-if="isLocal && !user.isLoggedIn" class="page-intro text-sm mt-3">
        <RouterLink to="/login" class="underline">登入</RouterLink>後，可保存之後的演練紀錄。
      </p>
    </template>
  </div>
</template>

<style scoped>
.result-summary { display: flex; align-items: center; justify-content: space-between; gap: 1rem; padding: clamp(1.25rem, 5vw, 2.35rem); background: var(--night); border-radius: 1.45rem; color: white; }
.result-copy { min-width: 0; }
.result-copy > p:first-child { margin-bottom: .4rem; color: #ffd0ad; font-weight: 750; }
.result-copy h1 { font-size: clamp(1.25rem, 4vw, 2rem); overflow-wrap: anywhere; }
.answer-count { margin-top: .65rem; color: #e6e9f6; }
.score { flex: none; display: grid; place-items: center; min-width: clamp(4.65rem, 14vw, 7rem); border: 1px solid #ffffff38; border-radius: 1rem; background: #ffffff0b; padding: .65rem; color: #ffbf91; }
.score strong { font-size: clamp(1.9rem, 6vw, 3.2rem); font-weight: 850; font-variant-numeric: tabular-nums; line-height: 1.15; }
.score span { color: #e6e9f6; font-size: .8rem; }
.review { margin-top: 1.6rem; }
.review h2 { font-size: 1.35rem; font-weight: 850; }
.review-item summary { min-height: 48px; cursor: pointer; padding: .75rem 1rem; font-weight: 750; }
.review-status { float: right; border-radius: .4rem; padding: .15rem .45rem; font-size: .8rem; }
.is-correct { background: #e8f6ee; color: #255c49; }
.has-risk { background: #fff0eb; color: #6f3025; }
.review-body { padding: .5rem 1rem 1rem; line-height: 1.65; overflow-wrap: anywhere; }
.review-dialogue { margin: .7rem 0; padding: .8rem; background: var(--canvas); border-radius: .7rem; white-space: pre-wrap; }
.review-choices { display: grid; gap: .4rem; margin-block: .75rem; }
.review-choices li { padding: .55rem .75rem; border: 1px solid var(--line); border-radius: .55rem; }
.review-choices small { display: block; font-size: .8rem; font-weight: 750; }
.result-actions { display: flex; flex-wrap: wrap; gap: .6rem; margin-top: 1.4rem; }
</style>
