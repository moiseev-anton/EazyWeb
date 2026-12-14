<script setup>
import { onMounted, ref } from 'vue'

const props = defineProps({ ready: Boolean })
// A new announcement should use a new key so earlier preferences do not hide it.
const storageKey = 'eazyclass:announcement:telegram-outage-2026-11:v1'
const loaded = ref(false)
const dismissed = ref(false)
const storageError = ref(false)

function dismiss() {
  dismissed.value = true
}

function dismissPermanently() {
  try {
    localStorage.setItem(storageKey, 'hidden')
    dismiss()
  } catch {
    storageError.value = true
  }
}

onMounted(() => {
  try {
    dismissed.value = localStorage.getItem(storageKey) === 'hidden'
  } catch {
    // The announcement remains usable when browser storage is unavailable.
  }
  loaded.value = true
})
</script>

<template>
  <aside
    v-if="loaded && props.ready && !dismissed"
    class="service-announcement"
    aria-labelledby="service-announcement-title"
    aria-describedby="service-announcement-description"
  >
    <header class="announcement-header">
      <span class="announcement-icon" aria-hidden="true">⚠️</span>
      <h2 id="service-announcement-title">Telegram-бот временно недоступен</h2>
      <button class="announcement-close" type="button" aria-label="Закрыть объявление" @click="dismiss">×</button>
    </header>
    <div id="service-announcement-description" class="announcement-copy">
      <p>Ждём восстановления хостинга Beget: на временном сервере доступ к Telegram ограничен.</p>
      <p class="announcement-availability"><strong>Пока EazyClass работает только через ВКонтакте.</strong></p>
      <p>Извините за неудобства! Сообщим, когда бот снова заработает.</p>
    </div>
    <p v-if="storageError" class="announcement-storage-error" role="alert">
      Не удалось сохранить выбор в браузере. Можно закрыть объявление на этот раз.
    </p>
    <footer class="announcement-actions">
      <button type="button" class="announcement-secondary" @click="dismissPermanently">Больше не показывать</button>
    </footer>
  </aside>
</template>

<style scoped>
.service-announcement {
  flex-shrink: 0;
  width: 100%;
  margin: 0;
  padding: 12px max(14px, env(safe-area-inset-right, 0px)) 0 max(14px, env(safe-area-inset-left, 0px));
  border: 1px solid var(--color-border);
  border-radius: 0;
  background: linear-gradient(var(--color-bg-surface-elevated), var(--color-bg-surface-elevated)), var(--color-bg-canvas);
  color: var(--color-text-primary);
}

@media (min-width: 768px) {
  .service-announcement {
    position: fixed;
    inset: auto 0 0 260px;
    width: calc(100% - 260px);
    z-index: 1001;
    max-height: 50dvh;
    overflow-y: auto;
    padding-bottom: env(safe-area-inset-bottom, 0px);
  }
}

.announcement-header {
  display: flex;
  align-items: flex-start;
  gap: 10px;
}

.announcement-icon { font-size: 16px; line-height: 1.4; }
.announcement-header h2 { flex: 1; margin: 0; font-size: 0.88rem; line-height: 1.4; }
.announcement-close {
  flex-shrink: 0;
  width: 44px;
  height: 44px;
  margin: -10px -10px -10px 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--color-text-secondary);
  font-size: 24px;
  cursor: pointer;
}

.announcement-copy { margin-top: 8px; font-size: 0.8rem; line-height: 1.5; color: var(--color-text-secondary); }
.announcement-copy p { margin: 0 0 4px; }
.announcement-copy p:last-child { margin-bottom: 0; }
.announcement-availability { color: var(--color-text-primary); }
.announcement-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; margin-top: 4px; }
.announcement-actions button { min-height: 44px; padding: 8px 10px; border-radius: var(--radius-sm); font-size: 0.78rem; font-weight: 500; cursor: pointer; }
.announcement-secondary { background: transparent; color: var(--color-text-secondary); }
.announcement-secondary:hover, .announcement-close:hover { background: var(--color-bg-hover); }
.service-announcement button:focus-visible { outline: 2px solid var(--color-accent); outline-offset: 3px; }
.announcement-storage-error { font-size: 0.85rem; color: var(--color-danger); }

</style>
