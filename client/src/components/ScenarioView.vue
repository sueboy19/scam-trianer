<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref } from 'vue';
import type { AppName, Step } from '../lib/api';
import PhoneMockup from './PhoneMockup.vue';

const props = defineProps<{ step: Step }>();
const emit = defineEmits<{ ready: [] }>();

const appNames: Record<AppName, { name: string; symbol: string }> = {
  phone: { name: '電話', symbol: '☎' },
  sms: { name: '簡訊', symbol: '•••' },
  line: { name: 'LINE', symbol: '•••' },
  ig: { name: 'Instagram', symbol: '◎' },
  fb: { name: 'Facebook', symbol: 'f' },
  telegram: { name: 'Telegram', symbol: '⌁' },
  twitter: { name: 'X', symbol: '×' },
  email: { name: '郵件', symbol: '✉' },
};
const defaultApp: Record<Step['uiType'], AppName> = {
  phone_call: 'phone', message: 'sms', chat: 'line', email: 'email', social_post: 'fb',
};

const app = computed(() => appNames[props.step.appName ?? defaultApp[props.step.uiType]]);
const isCall = computed(() => props.step.uiType === 'phone_call');
const isChat = computed(() => props.step.uiType === 'chat');
const sender = computed(() => props.step.sender || props.step.phone || '未知聯絡人');
const time = computed(() => props.step.timestamp?.match(/\d{1,2}:\d{2}/)?.[0] ?? '09:41');
const timestamp = computed(() => props.step.timestamp || '剛剛');
const dialogue = computed(() => (props.step.dialogue || '').replace(/\\n/g, '\n').trim());
const lines = computed(() => dialogue.value.split('\n').map((line) => line.trim()).filter(Boolean));
const preview = computed(() => props.step.subject || dialogue.value || props.step.scenario);
const separateNumber = computed(() => props.step.phone && props.step.phone !== sender.value ? props.step.phone : '');

const screen = ref<'incoming' | 'open' | 'ended'>('incoming');
const callEnded = ref<'declined' | 'hung-up'>('hung-up');
const shownLines = ref(0);
const elapsed = ref(0);
const unlocked = ref(false);
const panelHeading = ref<HTMLElement | null>(null);
const incomingControl = ref<HTMLButtonElement | null>(null);
const readingArea = ref<HTMLElement | null>(null);
let timer: ReturnType<typeof setInterval> | undefined;

const duration = computed(() => {
  const minutes = Math.floor(elapsed.value / 60);
  const seconds = elapsed.value % 60;
  return [minutes, seconds].map((value) => String(value).padStart(2, '0')).join(':');
});

function clearTimer() {
  clearInterval(timer);
  timer = undefined;
}

function unlock() {
  if (unlocked.value) return;
  unlocked.value = true;
  emit('ready');
}

function completeChat() {
  clearTimer();
  shownLines.value = lines.value.length;
  unlock();
}

async function open() {
  screen.value = 'open';
  if (isCall.value) {
    const connectedAt = Date.now();
    timer = setInterval(() => { elapsed.value = Math.floor((Date.now() - connectedAt) / 1000); }, 250);
    unlock();
  } else if (isChat.value && !unlocked.value && lines.value.length &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    timer = setInterval(() => {
      shownLines.value++;
      if (shownLines.value >= lines.value.length) completeChat();
    }, 650);
  } else {
    completeChat();
  }
  await nextTick();
  panelHeading.value?.focus();
}

async function endCall(reason: typeof callEnded.value) {
  clearTimer();
  callEnded.value = reason;
  screen.value = 'ended';
  unlock();
  await nextTick();
  panelHeading.value?.focus();
}

async function lock() {
  if (isChat.value) completeChat();
  screen.value = 'incoming';
  await nextTick();
  incomingControl.value?.focus();
}

async function showChat() {
  completeChat();
  await nextTick();
  readingArea.value?.focus();
}

onUnmounted(clearTimer);
</script>

<template>
  <PhoneMockup :dark="isCall || screen === 'incoming'" :time="time">
    <div v-if="isCall" class="call-screen">
      <div v-if="screen === 'incoming'" class="ringing">
        <p class="call-state">來電中</p>
        <div class="caller">
          <div class="caller-avatar" aria-hidden="true">{{ step.avatar || '☎' }}</div>
          <p class="caller-name">{{ sender }}</p>
          <p v-if="separateNumber" class="call-state">{{ separateNumber }}</p>
        </div>
        <div class="call-buttons">
          <button type="button" class="call-button" @click="endCall('declined')">
            <span class="call-icon decline" aria-hidden="true">☎</span>拒接
          </button>
          <button type="button" class="call-button" @click="open">
            <span class="call-icon accept" aria-hidden="true">☎</span>接聽
          </button>
        </div>
      </div>

      <template v-else>
        <header class="active-caller">
          <h2 ref="panelHeading" tabindex="-1">{{ sender }}</h2>
          <p v-if="separateNumber" class="call-state">{{ separateNumber }}</p>
          <p class="call-state">
            {{ screen === 'open' ? '通話中 · ' + duration : callEnded === 'declined' ? '已拒接來電' : '通話已結束 · ' + duration }}
          </p>
        </header>
        <div class="call-reading reading-area" tabindex="0" role="region" aria-label="通話內容">
          <p class="transcript-label">{{ callEnded === 'declined' ? '演練回放' : '通話字幕' }}</p>
          <p class="transcript">{{ dialogue || step.scenario }}</p>
        </div>
        <div v-if="screen === 'open'" class="call-buttons">
          <button type="button" class="call-button" @click="endCall('hung-up')">
            <span class="call-icon decline" aria-hidden="true">☎</span>掛斷
          </button>
        </div>
      </template>
    </div>

    <div v-else-if="screen === 'incoming'" class="lock-screen">
      <div class="lock-clock">
        <span class="lock-icon" aria-hidden="true"></span>
        <p>{{ time }}</p>
      </div>
      <button ref="incomingControl" type="button" class="notification" @click="open">
        <span class="notification-meta"><span class="app-symbol" aria-hidden="true">{{ app.symbol }}</span>{{ app.name }}<span>{{ timestamp }}</span></span>
        <strong>{{ sender }}</strong>
        <span class="notification-preview">{{ preview }}</span>
        <span class="notification-cta">點開通知</span>
      </button>
    </div>

    <div v-else class="reader" :class="{ 'chat-reader': isChat }">
      <header class="reader-header">
        <button type="button" class="reader-back" aria-label="返回通知" @click="lock"><span class="chevron chevron-back" aria-hidden="true"></span></button>
        <div>
          <h2 ref="panelHeading" tabindex="-1">{{ app.name }}</h2>
          <p>{{ isChat || step.uiType === 'message' ? sender : step.uiType === 'email' ? '收件匣' : '動態消息' }}</p>
        </div>
      </header>

      <div ref="readingArea" class="reading-area" tabindex="0" role="region" :aria-label="app.name + '內容'">
        <template v-if="isChat || step.uiType === 'message'">
          <details class="sender-details">
            <summary>{{ isChat ? '查看對話資料' : '查看寄件資訊' }}</summary>
            <div>{{ sender }}<br v-if="separateNumber" />{{ separateNumber }}</div>
          </details>
          <p class="message-timestamp">{{ timestamp }}</p>
          <div v-if="isChat" class="chat-messages" role="log" aria-label="聊天訊息">
            <div v-for="(line, index) in lines.slice(0, shownLines)" :key="index" class="bubble-row">
              <span class="message-avatar" aria-hidden="true">{{ step.avatar || app.symbol }}</span>
              <p class="bubble">{{ line }}</p>
            </div>
          </div>
          <p v-else class="bubble">{{ dialogue || step.scenario }}</p>
          <div v-if="isChat && shownLines < lines.length" class="typing">
            <span aria-hidden="true"><i></i><i></i><i></i></span>
            <small>輸入中…</small>
          </div>
        </template>

        <article v-else class="reader-article">
          <h3 v-if="step.uiType === 'email' && step.subject">{{ step.subject }}</h3>
          <header class="article-sender">
            <span class="message-avatar" aria-hidden="true">{{ step.avatar || app.symbol }}</span>
            <div>
              <strong>{{ sender }}</strong>
              <p>{{ timestamp }}</p>
              <p v-if="separateNumber">{{ separateNumber }}</p>
            </div>
          </header>
          <p class="article-text">{{ dialogue || step.scenario }}</p>
          <div v-if="step.uiType === 'social_post' && step.postImage" class="post-media">{{ step.postImage }}</div>
        </article>
      </div>
      <div v-if="isChat && shownLines < lines.length" class="chat-tools">
        <button type="button" @click="showChat">顯示全部訊息</button>
      </div>
    </div>
  </PhoneMockup>
</template>

<style scoped>
.call-screen, .lock-screen, .reader { display: flex; flex-direction: column; height: 100%; }
.call-screen, .lock-screen { background: radial-gradient(ellipse at 90% 73%, #685170 0%, transparent 53%), linear-gradient(170deg, #202941 0%, #303d62 60%, #292946 100%); }
.call-screen { padding: .7rem 1.15rem 1rem; }
.ringing { min-height: 0; flex: 1; display: flex; flex-direction: column; justify-content: space-between; align-items: center; gap: .8rem; text-align: center; padding-block: .8rem .35rem; }
.call-state { color: #edf0ff; font-size: .85rem; font-variant-numeric: tabular-nums; }
.caller { display: grid; justify-items: center; gap: .45rem; }
.caller-avatar { width: 4.7rem; height: 4.7rem; display: grid; place-items: center; margin-bottom: .2rem; border: 1px solid #ffffff30; border-radius: 50%; background: #ffffff19; font-size: 1.9rem; animation: ring-pulse 2s ease-out infinite; }
.caller-name, .active-caller h2 { font-size: 1.3rem; font-weight: 750; overflow-wrap: anywhere; }
.call-buttons { display: flex; justify-content: center; gap: clamp(2rem, 6vw, 4.5rem); padding-block: .5rem; }
.call-button { display: grid; justify-items: center; gap: .35rem; color: #fff; font-size: .9rem; font-weight: 650; }
.call-icon { width: 3.4rem; height: 3.4rem; display: grid; place-items: center; border-radius: 50%; font-size: 1.5rem; color: #111a27; }
.call-button:active .call-icon { transform: scale(.94); }
.accept { background: #8be6c3; }
.decline { background: #ffb4ad; }
.active-caller { text-align: center; margin-block: .4rem .85rem; }
.active-caller .call-state { margin-top: .15rem; }
.reading-area { overflow: auto; flex: 1; min-height: 0; scrollbar-width: thin; overscroll-behavior-y: contain; }
.reading-area:focus-visible { outline-offset: -3px; }
.call-reading { padding: .85rem; border: 1px solid #ffffff26; border-radius: .9rem; background: #111a2a70; }
.transcript-label { font-size: .8rem; font-weight: 700; color: #cfd7ef; margin-bottom: .45rem; }
.transcript, .article-text, .bubble { white-space: pre-wrap; overflow-wrap: anywhere; line-height: 1.65; font-size: .95rem; }
.lock-screen { padding: 1.35rem 1rem; overflow: auto; }
.lock-clock { display: grid; justify-items: center; gap: .55rem; margin: clamp(.5rem, 4vh, 2.2rem) 0 1.5rem; text-align: center; }
.lock-clock p { font-size: clamp(3rem, 8vw, 4.45rem); font-weight: 600; line-height: 1; letter-spacing: -.07em; font-variant-numeric: tabular-nums; }
.lock-icon { width: .8rem; height: .6rem; border-radius: 2px; background: #e1e6ff; position: relative; }
.lock-icon::before { content: ''; position: absolute; width: .5rem; height: .42rem; top: -.32rem; left: .15rem; border: 2px solid #e1e6ff; border-bottom: 0; border-radius: .4rem .4rem 0 0; }
.notification { display: grid; gap: .4rem; width: 100%; padding: .85rem; border: 1px solid #ffffff40; border-radius: 1rem; background: #e9eefb; text-align: left; color: #1c2233; animation: slide-down .35s ease-out; }
.notification:hover { background: #fff; }
.notification-meta { display: flex; align-items: center; gap: .4rem; font-size: .8rem; font-weight: 650; color: #46526b; }
.notification-meta > :last-child { margin-left: auto; }
.app-symbol, .message-avatar { flex: none; display: grid; place-items: center; width: 1.7rem; height: 1.7rem; border-radius: .5rem; background: #ccecdf; color: #235d50; font-weight: 850; }
.notification strong { overflow-wrap: anywhere; }
.notification-preview { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; overflow: hidden; overflow-wrap: anywhere; font-size: .875rem; }
.notification-cta { font-size: .8rem; font-weight: 750; color: #384c7f; }
.reader { background: #f5f6f9; }
.reader-header { display: flex; align-items: center; gap: .45rem; border-bottom: 1px solid #e4e7ee; padding: .3rem .75rem; background: #fff; }
.reader-header h2 { font-size: 1rem; font-weight: 800; }
.reader-header p { font-size: .8rem; color: #535d70; overflow-wrap: anywhere; }
.reader-back { width: 44px; height: 44px; flex: none; border-radius: .8rem; color: #344b80; background: #f1f3f8; }
.reader-back:hover { background: #e8edf7; }
.reader .reading-area { padding: .75rem; }
.chat-reader { background: #dae7e9; }
.sender-details { border-radius: .75rem; background: #ffffffb8; font-size: .85rem; color: #303c55; }
.sender-details summary { cursor: pointer; min-height: 44px; padding: .7rem; font-weight: 650; }
.sender-details div { padding: 0 .7rem .7rem; overflow-wrap: anywhere; }
.message-timestamp { text-align: center; padding-block: .75rem; color: #535d70; font-size: .8rem; }
.bubble-row { display: flex; align-items: flex-start; gap: .45rem; margin-bottom: .55rem; }
.message-avatar { width: 2rem; height: 2rem; border-radius: 50%; background: #d5def3; color: #35466b; }
.bubble { align-self: flex-start; max-width: 92%; min-width: 0; padding: .6rem .75rem; border: 1px solid #d8e1e7; border-radius: .3rem 1rem 1rem 1rem; background: white; }
.typing { display: flex; align-items: center; gap: .5rem; color: #35485a; margin-inline-start: 2.45rem; }
.typing span { display: flex; gap: 3px; }
.typing i { width: 4px; height: 4px; background: currentColor; border-radius: 50%; animation: typing-dots .95s ease infinite; }
.typing i:nth-child(2) { animation-delay: .12s; }
.typing i:nth-child(3) { animation-delay: .24s; }
.chat-tools { border-top: 1px solid #d2dde5; padding: .4rem .75rem; background: #fff; }
.chat-tools button { width: 100%; min-height: 44px; border-radius: .75rem; color: #284a6d; background: #eaf1f8; font-weight: 700; font-size: .875rem; }
.reader-article { border: 1px solid #e3e6ee; border-radius: .9rem; background: #fff; padding: .85rem; }
.reader-article h3 { margin-bottom: .7rem; font-weight: 800; overflow-wrap: anywhere; }
.article-sender { display: flex; align-items: center; gap: .55rem; margin-bottom: .85rem; }
.article-sender div { min-width: 0; overflow-wrap: anywhere; }
.article-sender p { font-size: .8rem; color: #535d70; }
.post-media { display: grid; place-items: center; min-height: 6rem; border-radius: .75rem; margin-top: .7rem; background: #eeeef8; font-size: 2rem; overflow-wrap: anywhere; }
</style>
