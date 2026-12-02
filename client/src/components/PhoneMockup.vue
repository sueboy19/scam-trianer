<script setup lang="ts">
withDefaults(defineProps<{ dark?: boolean; time?: string }>(), { dark: false, time: '09:41' });
</script>

<template>
  <div class="phone-device">
    <div class="phone-screen" :class="{ 'phone-dark': dark }">
      <div class="phone-status" aria-hidden="true">
        <span>{{ time }}</span>
        <span class="phone-camera"></span>
        <span class="phone-indicators">
          <span class="signal"><i></i><i></i><i></i><i></i></span>
          <span class="wifi"></span>
          <span class="battery"></span>
        </span>
      </div>
      <div class="phone-app"><slot /></div>
      <div class="phone-bottom" aria-hidden="true"><span></span></div>
    </div>
  </div>
</template>

<style scoped>
.phone-device { position: relative; width: min(100%, 21.25rem); margin-inline: auto; padding: 7px; background: #141825; border-radius: 2.45rem; border: 1px solid #9298aa; box-shadow: 0 24px 45px #11152926, 0 4px 10px #11152920; }
.phone-screen { height: clamp(28rem, 73dvh, 39rem); overflow: hidden; display: flex; flex-direction: column; background: #fff; color: #181c2a; border-radius: 1.95rem; }
.phone-dark { color: #fff; background: #202941; }
.phone-status { position: relative; flex: none; height: 2.48rem; display: flex; align-items: center; justify-content: space-between; padding-inline: 1.25rem; font-size: .8rem; font-weight: 750; font-variant-numeric: tabular-nums; }
.phone-camera { position: absolute; left: 50%; top: .59rem; transform: translateX(-50%); width: 4.55rem; height: 1.05rem; border-radius: 1rem; background: #111423; }
.phone-indicators, .signal { display: flex; align-items: end; gap: 3px; }
.phone-indicators { align-items: center; gap: 6px; }
.signal { gap: 2px; }
.signal i { width: 2px; border-radius: 2px; background: currentColor; height: 4px; }
.signal i:nth-child(2) { height: 6px; }
.signal i:nth-child(3) { height: 8px; }
.signal i:nth-child(4) { height: 10px; }
.wifi { position: relative; width: 12px; height: 9px; border-top: 2px solid currentColor; border-radius: 50%; }
.wifi::before, .wifi::after { content: ''; position: absolute; inset: 2px 2px auto; height: 5px; border-top: 2px solid currentColor; border-radius: 50%; }
.wifi::after { inset: 5px 5px auto; height: 1px; }
.battery { position: relative; width: 15px; height: 9px; border: 1px solid currentColor; border-radius: 3px; }
.battery::before { content: ''; position: absolute; inset: 1px 3px 1px 1px; border-radius: 1px; background: currentColor; }
.battery::after { content: ''; position: absolute; top: 2px; right: -3px; width: 1px; height: 3px; background: currentColor; }
.phone-app { flex: 1; min-height: 0; }
.phone-bottom { flex: none; display: grid; place-items: center; height: .8rem; }
.phone-bottom span { width: 30%; height: 3px; border-radius: 1rem; background: currentColor; opacity: .75; }
@media (max-width: 700px) {
  .phone-device { width: 100%; border: 0; padding: 0; border-radius: 0; box-shadow: none; }
  .phone-screen { height: clamp(22rem, calc(100dvh - 8rem - var(--phone-bottom-space, 0rem)), 44rem); border-radius: 0; }
  .phone-status { padding-inline: 1.4rem; }
}
</style>
