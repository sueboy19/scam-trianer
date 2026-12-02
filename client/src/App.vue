<script setup lang="ts">
import { computed, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { useUserStore } from './stores/user';

const route = useRoute();
const user = useUserStore();
const immersive = computed(() => route.name === 'quiz');
const practiceActive = computed(() => ['home', 'scenario-list', 'result'].includes(String(route.name)));

onMounted(() => user.fetchMe());
</script>

<template>
  <div class="site-shell" :class="{ 'site-shell--immersive': immersive }">
    <header v-if="!immersive" class="site-header">
      <div class="page-wrap header-inner">
        <RouterLink to="/" class="wordmark">
          <span class="brand-mark" aria-hidden="true">✓</span>
          <span>防詐達人</span>
        </RouterLink>
        <nav aria-label="主要導覽" class="site-nav">
          <RouterLink to="/" :class="{ active: practiceActive }">情境演練</RouterLink>
          <RouterLink to="/stats" active-class="active">常犯錯誤</RouterLink>
          <RouterLink v-if="user.isLoggedIn" to="/history" active-class="active">我的紀錄</RouterLink>
        </nav>
        <RouterLink to="/login" class="account-link" :aria-label="user.isLoggedIn ? '帳號設定' : '登入'">
          <img v-if="user.info?.image" :src="user.info.image" alt="" />
          <span v-else>{{ user.isLoggedIn ? '帳號' : '登入' }}</span>
        </RouterLink>
      </div>
    </header>

    <main class="site-main" :class="{ 'page-wrap': !immersive }">
      <RouterView :key="route.path" />
    </main>

    <footer v-if="!immersive" class="page-wrap site-footer">
      <span>防詐達人 · 台灣防詐情境演練</span>
      <span>反詐騙諮詢專線 <strong>165</strong></span>
    </footer>
  </div>
</template>

<style scoped>
.site-shell { min-height: 100dvh; display: flex; flex-direction: column; }
.site-shell--immersive { background: #eaeef5; }
.site-header { background: #fff; border-bottom: 1px solid var(--line); }
.header-inner { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; min-height: 4.4rem; gap: 1rem; }
.wordmark { display: inline-flex; align-items: center; gap: .6rem; justify-self: start; white-space: nowrap; font-size: 1.13rem; font-weight: 850; letter-spacing: -.025em; }
.brand-mark { display: grid; place-items: center; width: 2.05rem; height: 2.15rem; clip-path: polygon(50% 0, 96% 15%, 90% 63%, 74% 85%, 50% 100%, 26% 85%, 10% 63%, 4% 15%); background: var(--night); color: var(--accent); font-weight: 900; }
.site-nav { display: flex; gap: .3rem; }
.site-nav a, .account-link { min-height: 44px; display: flex; align-items: center; border-radius: .65rem; padding: .4rem .8rem; color: var(--muted); white-space: nowrap; font-size: .9rem; font-weight: 650; }
.site-nav a:hover, .site-nav .active { color: var(--ink); background: #eef0f7; }
.account-link { justify-content: center; justify-self: end; color: var(--ink); border: 1px solid var(--line); }
.account-link:hover { background: var(--canvas); }
.account-link img { width: 1.75rem; height: 1.75rem; border-radius: 50%; object-fit: cover; }
.site-main { flex: 1; padding-block: clamp(1.3rem, 3vw, 2.5rem) 3rem; }
.site-shell--immersive .site-main { padding: 0; }
.site-footer { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .5rem 1.5rem; padding-block: 1.25rem; color: var(--muted); border-top: 1px solid var(--line); font-size: .85rem; }
.site-footer strong { color: var(--ink); }
@media (max-width: 639px) {
  .header-inner { grid-template-columns: 1fr auto; gap: .2rem .75rem; padding-top: .55rem; }
  .site-nav { grid-column: 1 / -1; grid-row: 2; gap: .25rem; padding-bottom: .45rem; }
  .site-nav a { justify-content: center; flex: 1; padding-inline: .35rem; }
}
</style>
