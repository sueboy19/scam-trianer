<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { api, type ScenarioSummary } from '../lib/api';
import { categories } from '../lib/categories';
import ScenarioLink from '../components/ScenarioLink.vue';

const scenarios = ref<ScenarioSummary[]>([]);
const loading = ref(true);
const failed = ref(false);
const featured = computed(() =>
  scenarios.value.find((scenario) => scenario.id === 'phishing-sms-post') ?? scenarios.value[0]
);

function count(id: string) {
  return scenarios.value.filter((scenario) => scenario.category === id).length;
}

async function load() {
  loading.value = true;
  failed.value = false;
  try {
    const data = await api.get<{ scenarios: ScenarioSummary[] }>('/api/scenarios');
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
  <div class="home">
    <section class="hero" aria-labelledby="home-title">
      <div class="hero-copy">
        <p class="hero-label"><span></span> 互動式防詐演練</p>
        <h1 id="home-title">收到可疑訊息，<br />你會怎麼做？</h1>
        <p class="hero-intro">在模擬手機上接來電、看通知、讀對話。試著做出你的選擇，看看哪些細節值得查證。</p>
        <div class="hero-actions">
          <RouterLink v-if="featured" :to="`/quiz/${featured.id}`" class="btn-primary">開始一場演練</RouterLink>
          <a href="#practice-categories" :class="featured ? 'hero-secondary' : 'btn-primary'">瀏覽情境</a>
        </div>
      </div>

      <div class="hero-visual" aria-hidden="true">
        <div class="visual-orbit"></div>
        <div class="preview-phone">
          <div class="preview-screen">
            <div class="preview-camera"></div>
            <div class="preview-time">09:41</div>
            <div class="preview-date">星期三</div>
            <div class="preview-notification">
              <div class="preview-app"><span>•••</span> 訊息 <small>剛剛</small></div>
              <strong>包裹配送通知</strong>
              <p>您的包裹無法送達，請確認收件資訊。</p>
            </div>
            <div class="preview-home"></div>
          </div>
        </div>
      </div>
    </section>

    <section id="practice-categories" aria-labelledby="category-title">
      <div class="section-head">
        <h2 id="category-title">選擇演練類別</h2>
        <p>從你最常遇到的情境開始。</p>
      </div>
      <div class="category-grid">
        <RouterLink v-for="category in categories" :key="category.id" :to="`/category/${category.id}`"
          class="card practice-card category-card" :class="`tone-${category.tone}`">
          <div class="category-top">
            <span class="category-symbol" aria-hidden="true">{{ category.icon }}</span>
            <span v-if="!loading && !failed" class="category-count">{{ count(category.id) }} 個情境</span>
          </div>
          <div class="category-name">
            <h3>{{ category.label }}</h3>
            <span class="chevron" aria-hidden="true"></span>
          </div>
          <p>{{ category.description }}</p>
        </RouterLink>
      </div>
    </section>

    <div v-if="loading" class="status-card" role="status">正在載入情境…</div>
    <div v-else-if="failed" class="card status-card" role="status">
      <p>目前無法載入情境，請再試一次。</p>
      <button type="button" class="btn-ghost mt-3" @click="load">重新載入</button>
    </div>
    <section v-else-if="scenarios.length" aria-labelledby="featured-title">
      <div class="section-head"><h2 id="featured-title">推薦演練</h2></div>
      <div class="scenario-grid">
        <ScenarioLink v-for="scenario in scenarios.slice(0, 4)" :key="scenario.id" :scenario="scenario" />
      </div>
    </section>
  </div>
</template>

<style scoped>
.home { display: grid; gap: clamp(1.6rem, 4vw, 3rem); }
.hero { position: relative; isolation: isolate; display: grid; grid-template-columns: 1.12fr .88fr; align-items: center; overflow: hidden; min-height: 25rem; border-radius: 1.8rem; background: #181c30; color: #fff; }
.hero-copy { position: relative; z-index: 1; padding: clamp(2rem, 5vw, 4rem); }
.hero-label { display: flex; align-items: center; gap: .55rem; margin-bottom: 1rem; color: #ffd1af; font-size: .9rem; font-weight: 750; letter-spacing: .08em; }
.hero-label span { width: .48rem; height: .48rem; border-radius: 50%; background: var(--accent); }
.hero h1 { font-size: clamp(2.25rem, 5vw, 4.25rem); line-height: 1.13; font-weight: 850; letter-spacing: -.055em; }
.hero-intro { max-width: 24rem; margin-top: 1.1rem; line-height: 1.75; color: #d5d9e9; }
.hero-actions { display: flex; align-items: center; gap: .8rem 1rem; flex-wrap: wrap; margin-top: 1.55rem; }
.hero-secondary { display: grid; align-items: center; min-height: 44px; padding-inline: .5rem; color: #f1f2f8; font-weight: 650; }
.hero-secondary:hover { text-decoration: underline; }
.hero-visual { min-height: 100%; position: relative; display: grid; place-items: center; overflow: hidden; background: radial-gradient(ellipse at 55% 65%, #434b7b 0%, #282e4c 51%, #181c30 75%); }
.visual-orbit { position: absolute; width: min(90%, 25rem); aspect-ratio: 1; border: 1px solid #a8b5f04d; border-radius: 50%; box-shadow: 0 0 0 22px #a8b5f015, 0 0 0 55px #a8b5f00e; }
.preview-phone { position: absolute; width: clamp(11.4rem, 24vw, 15.5rem); aspect-ratio: 9/17; top: 2.5rem; transform: rotate(11deg); border: 1px solid #a4acc4; border-radius: 2rem; padding: 5px; background: #151826; box-shadow: 0 20px 55px #080b20a0; }
.preview-screen { height: 100%; position: relative; overflow: hidden; border-radius: 1.65rem; background: radial-gradient(ellipse at 95% 62%, #e89970 0%, #985d82 28%, transparent 56%), linear-gradient(155deg, #202a4d 20%, #455184 58%, #737db3); padding: 2.8rem .7rem 1rem; text-align: center; }
.preview-camera { position: absolute; top: .55rem; left: 50%; transform: translateX(-50%); border-radius: 1rem; width: 3rem; height: .75rem; background: #141622; }
.preview-time { font-size: clamp(2rem, 4vw, 3.4rem); line-height: 1; font-weight: 650; letter-spacing: -.07em; font-variant-numeric: tabular-nums; }
.preview-date { margin-top: .5rem; font-size: .82rem; color: #eef0ff; }
.preview-notification { margin-top: 1.35rem; text-align: left; border: 1px solid #ffffff55; border-radius: .8rem; padding: .65rem; background: #222641d9; box-shadow: 0 10px 20px #14162e4d; font-size: .78rem; }
.preview-app { display: flex; align-items: center; gap: .4rem; margin-bottom: .35rem; color: #edf2ff; }
.preview-app span { display: grid; place-items: center; width: 1.25rem; height: 1.25rem; border-radius: .35rem; background: #b9f0d9; color: #22423a; font-weight: 900; }
.preview-app small { margin-left: auto; font-size: .7rem; }
.preview-notification p { margin-top: .2rem; color: #edf2ff; }
.preview-home { position: absolute; bottom: .55rem; left: 34%; right: 34%; height: 3px; border-radius: .5rem; background: white; }
.section-head { margin-bottom: 1rem; }
.section-head h2 { font-size: clamp(1.35rem, 3vw, 1.75rem); font-weight: 800; letter-spacing: -.025em; }
.section-head p { color: var(--muted); margin-top: .2rem; }
.category-grid, .scenario-grid { display: grid; gap: .8rem; }
.category-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.scenario-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.category-card { padding: 1rem; }
.category-top, .category-name { display: flex; justify-content: space-between; align-items: center; gap: .5rem; }
.category-symbol { color: var(--tile-ink); }
.category-count { font-size: .8rem; color: var(--muted); }
.category-name { margin-top: .85rem; }
.category-name h3 { font-size: 1.12rem; font-weight: 800; }
.category-name .chevron { color: var(--tile-ink); margin-right: .2rem; }
.category-card p { margin-top: .3rem; font-size: .875rem; color: var(--muted); }
@media (max-width: 700px) {
  .hero { grid-template-columns: 1fr; min-height: auto; }
  .hero-visual { min-height: 14.5rem; }
  .hero-copy { padding: 1.65rem 1.45rem .75rem; }
  .preview-phone { top: .5rem; }
  .visual-orbit { width: min(75%, 19rem); }
  .category-grid, .scenario-grid { grid-template-columns: 1fr; }
}
</style>
