<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useUserStore } from '../stores/user';
import { signInWith, signOut, type SocialProvider } from '../lib/auth';

const router = useRouter();
const user = useUserStore();
const error = ref('');

const providers: Array<{ id: SocialProvider; label: string; icon: string; color: string }> = [
  { id: 'google', label: 'Google 登入', icon: '🔵', color: 'hover:bg-slate-50' },
  { id: 'line', label: 'LINE 登入', icon: '🟢', color: 'hover:bg-green-50' },
  { id: 'facebook', label: 'Facebook 登入', icon: '🔵', color: 'hover:bg-blue-50' },
  { id: 'instagram', label: 'Instagram 登入', icon: '🟣', color: 'hover:bg-fuchsia-50' },
];

async function handleSignIn(p: SocialProvider) {
  error.value = '';
  try {
    await signInWith(p);
    // signInWith 會觸發 redirect，下面程式碼不一定執行
  } catch (e) {
    error.value = '登入失敗。' + (e as Error).message;
  }
}

async function handleSignOut() {
  await signOut();
  user.clear();
  router.push('/');
}
</script>

<template>
  <div class="max-w-md mx-auto">
    <div class="card p-6 sm:p-8">
      <h1 class="page-heading">{{ user.isLoggedIn ? '你的帳號' : '登入防詐達人' }}</h1>
      <p class="page-intro mt-2 mb-6">登入後即可保存成績並查看歷次演練結果。</p>

      <p v-if="user.loading" class="page-intro" role="status">正在確認登入狀態…</p>
      <template v-else-if="user.isLoggedIn">
        <p class="mb-4 font-semibold">{{ user.info?.name }}</p>
        <button class="btn-ghost w-full" @click="handleSignOut">登出</button>
      </template>
      <template v-else>
        <div class="space-y-3">
          <button
            v-for="p in providers"
            :key="p.id"
            class="btn-ghost w-full !py-3 justify-start"
            :class="p.color"
            @click="handleSignIn(p.id)"
          >
            <span class="text-xl">{{ p.icon }}</span>
            <span>{{ p.label }}</span>
          </button>
        </div>
        <p v-if="error" class="mt-4 text-sm text-red-800" role="alert">{{ error }}</p>
        <RouterLink to="/" class="back-link mt-4 underline">以訪客身分開始演練</RouterLink>
      </template>
    </div>
  </div>
</template>
