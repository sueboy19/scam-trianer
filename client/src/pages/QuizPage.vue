<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api, type AttemptDetail, type AttemptResult, type ScenarioDetail } from '../lib/api';
import { useUserStore } from '../stores/user';
import ScenarioView from '../components/ScenarioView.vue';
import ChoiceButton from '../components/ChoiceButton.vue';
import FeedbackCard from '../components/FeedbackCard.vue';

const route = useRoute();
const router = useRouter();
const user = useUserStore();
const id = String(route.params.id);
const scenario = ref<ScenarioDetail | null>(null);
const loading = ref(true);
const error = ref('');
const saveError = ref('');
const stepIdx = ref(0);
const selectedIdx = ref<number | null>(null);
const responses = ref<Array<{ stepIndex: number; choiceIndex: number; isCorrect: boolean }>>([]);
const submitting = ref(false);
const startedAt = Date.now();
const phoneReady = ref(false);
const scenarioHeading = ref<HTMLElement | null>(null);
const decisionHeading = ref<HTMLElement | null>(null);
const feedbackHeading = ref<HTMLElement | null>(null);

const currentStep = computed(() => scenario.value?.steps[stepIdx.value]);
const isReflection = computed(() => !currentStep.value?.dialogue?.trim());
const scenarioReady = computed(() => isReflection.value || phoneReady.value);
const selectedChoice = computed(() => selectedIdx.value === null ? undefined : currentStep.value?.choices[selectedIdx.value]);
const total = computed(() => scenario.value?.steps.length ?? 0);
const isLast = computed(() => stepIdx.value + 1 === total.value);
const hint = computed(() => {
  if (currentStep.value?.uiType === 'phone_call') return '在手機上接聽或拒接這通來電。';
  if (currentStep.value?.uiType === 'chat') return '點開通知，讀完對話後即可作答。';
  return '點開手機上的通知，查看完整內容。';
});

async function load() {
  loading.value = true;
  error.value = '';
  try {
    const data = await api.get<{ scenario: ScenarioDetail }>(`/api/scenarios/${encodeURIComponent(id)}`);
    if (!data.scenario.steps.length) throw new Error('此情境目前沒有演練內容。');
    scenario.value = data.scenario;
  } catch (e) {
    error.value = (e as Error).message;
  } finally {
    loading.value = false;
  }
}

onMounted(load);

async function choose(index: number) {
  const step = currentStep.value;
  if (!step || !scenarioReady.value || selectedIdx.value !== null || !step.choices[index]) return;
  selectedIdx.value = index;
  responses.value.push({ stepIndex: step.stepIndex, choiceIndex: index, isCorrect: step.choices[index].correct });
  await nextTick();
  feedbackHeading.value?.focus();
}

async function next() {
  if (submitting.value || selectedIdx.value === null) return;
  if (isLast.value) {
    await finish();
    return;
  }
  stepIdx.value++;
  selectedIdx.value = null;
  phoneReady.value = false;
  await nextTick();
  scenarioHeading.value?.focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
}

async function finish() {
  if (!scenario.value || user.loading) return;
  submitting.value = true;
  saveError.value = '';
  try {
    if (user.isLoggedIn) {
      const data = await api.post<AttemptResult>('/api/attempts', {
        scenarioId: scenario.value.id, startedAt, responses: responses.value,
      });
      await router.push({ name: 'result', params: { attemptId: data.attempt.id } });
    } else {
      const correct = responses.value.filter((response) => response.isCorrect).length;
      const review = scenario.value.steps.map((step, index) => ({
        stepIndex: step.stepIndex,
        uiType: step.uiType,
        scenario: step.scenario,
        dialogue: step.dialogue,
        image: step.image,
        choices: step.choices.map((choice) => ({ ...choice })),
        selectedIndex: responses.value[index].choiceIndex,
        isCorrect: responses.value[index].isCorrect,
      })) satisfies AttemptDetail['review'];

      await router.push({
        name: 'result',
        params: { attemptId: 'local' },
        query: {
          local: '1',
          scenario: scenario.value.id,
          title: scenario.value.title,
          icon: scenario.value.icon,
          score: String(Math.round((correct / total.value) * 100)),
          total: String(total.value),
          correct: String(correct),
        },
        state: { review },
      });
    }
  } catch (e) {
    saveError.value = '無法完成演練。' + (e as Error).message;
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <div v-if="loading" class="status-card" role="status">正在載入演練…</div>
  <div v-else-if="error" class="page-wrap card status-card mt-6" role="status">
    <p>{{ error }}</p>
    <div class="mt-4 flex flex-wrap justify-center gap-2">
      <RouterLink to="/" class="btn-ghost">回到首頁</RouterLink>
      <button type="button" class="btn-primary" @click="load">重新載入</button>
    </div>
  </div>

  <div v-else-if="scenario && currentStep" class="quiz">
    <header class="quiz-header">
      <div class="page-wrap">
        <div class="quiz-toolbar">
          <RouterLink :to="`/category/${scenario.category}`" class="back-link">
            <span class="chevron chevron-back" aria-hidden="true"></span> 離開演練
          </RouterLink>
          <span class="simulation"><span aria-hidden="true"></span> {{ isReflection ? '情境回顧' : '模擬演練' }}</span>
          <span class="step-counter">第 {{ stepIdx + 1 }} / {{ total }} 題</span>
        </div>
        <div class="progress-track" role="progressbar" aria-label="作答進度" :aria-valuenow="responses.length" :aria-valuemax="total">
          <div :style="{ width: (responses.length / total) * 100 + '%' }"></div>
        </div>
      </div>
    </header>

    <div class="page-wrap quiz-layout" :class="{ 'reflection-layout': isReflection }">
      <h1 ref="scenarioHeading" tabindex="-1" class="quiz-title">{{ scenario.title }}</h1>
      <div v-if="!isReflection" class="phone-stage" :class="{ 'phone-stage--with-action': scenarioReady && !selectedChoice }">
        <ScenarioView :key="stepIdx" :step="currentStep" @ready="phoneReady = true" />
        <button v-if="scenarioReady && !selectedChoice" type="button" class="btn-primary mobile-decision" @click="decisionHeading?.focus()">前往作答</button>
      </div>

      <section class="decision card" aria-labelledby="decision-title">
        <h2 id="decision-title" ref="decisionHeading" tabindex="-1">你會怎麼做？</h2>
        <p class="scenario-prompt">{{ currentStep.scenario }}</p>

        <p v-if="!scenarioReady" class="decision-hint" role="status">{{ hint }}</p>
        <Transition :key="stepIdx" name="fade-up">
          <div v-if="scenarioReady" class="decision-choices">
            <ChoiceButton v-for="(choice, index) in currentStep.choices" :key="index"
              :choice="choice" :index="index" :revealed="!!selectedChoice" :selected="selectedIdx === index"
              @choose="choose" />
          </div>
        </Transition>

        <div v-if="selectedChoice" ref="feedbackHeading" tabindex="-1" class="decision-feedback" aria-label="作答解析">
          <FeedbackCard :selected-choice="selectedChoice" />
          <p v-if="saveError" class="save-error" role="alert">{{ saveError }}</p>
          <button type="button" class="btn-primary w-full mt-4" :disabled="submitting || (isLast && user.loading)" @click="next">
            {{ submitting ? '處理中…' : isLast ? '查看演練結果' : '下一題' }}
          </button>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.quiz-header { position: sticky; top: 0; z-index: 3; background: #f9faff; border-bottom: 1px solid #dce1ec; }
.quiz-toolbar { min-height: 3.55rem; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: .5rem; }
.quiz-toolbar .back-link { justify-self: start; }
.simulation, .step-counter { color: #414b62; font-weight: 650; font-size: .875rem; }
.simulation { display: flex; align-items: center; gap: .4rem; }
.simulation span { width: .45rem; height: .45rem; border-radius: 50%; background: var(--accent-ink); }
.step-counter { text-align: right; font-variant-numeric: tabular-nums; }
.progress-track { height: 4px; background: #e1e5ef; border-radius: 1rem; margin-bottom: .45rem; overflow: hidden; }
.progress-track div { height: 100%; background: #b8562c; border-radius: 1rem; transition: width .25s ease; }
.quiz-layout { display: grid; grid-template-columns: minmax(18rem, 1fr) minmax(18rem, 1.05fr); align-items: start; max-width: 59rem; gap: .9rem 1.35rem; padding-block: 1.25rem 2rem; }
.reflection-layout { display: block; max-width: 38rem; }
.reflection-layout .decision { margin-top: .9rem; }
.quiz-title { grid-column: 1 / -1; font-size: clamp(1.25rem, 3vw, 1.9rem); font-weight: 850; line-height: 1.35; }
.phone-stage { padding: 1.25rem; background: radial-gradient(ellipse at top, #f4f5fc, #dce1f0); border: 1px solid #d8deeb; border-radius: 1.45rem; }
.mobile-decision { display: none; }
.decision { padding: clamp(1rem, 3vw, 1.65rem); }
.decision h2 { font-size: 1.35rem; font-weight: 850; line-height: 1.3; }
.scenario-prompt { margin-top: .55rem; color: var(--muted); line-height: 1.65; }
.decision-hint { border: 1px dashed #bcc8df; background: #f1f4fb; color: #404e6b; padding: 1rem; margin-top: 1.15rem; border-radius: .85rem; font-size: .95rem; }
.decision-choices { display: grid; gap: .55rem; margin-top: 1.15rem; }
.decision-feedback { margin-top: 1rem; }
.save-error { color: #9e392c; font-size: .9rem; margin-top: .65rem; }
@media (max-width: 700px) {
  .quiz-layout { width: 100%; display: flex; flex-direction: column; gap: 0; padding-block: 0 1.25rem; }
  .quiz-title { width: 100%; padding: .65rem 1rem; background: #f9faff; font-size: 1rem; }
  .phone-stage { width: 100%; padding: 0; border: 0; border-radius: 0; background: #202941; }
  .phone-stage--with-action { --phone-bottom-space: 3.65rem; }
  .decision { margin: 1rem auto 0; width: calc(100% - 2rem); }
  .mobile-decision { display: flex; width: calc(100% - 2rem); margin: .5rem auto .85rem; }
}
</style>
