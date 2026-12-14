<template>
  <div class="tg-auth">
    <div v-if="authStore.isAuthenticated" class="logged">
      <div class="user-line">
        Войти как <strong>{{ displayName }}</strong>
      </div>
      <button class="tg-logout" @click="logout">Выйти</button>
    </div>

    <div v-else class="auth-buttons">
      <button
        class="tg-btn"
        :class="{ 'tg-btn-unavailable': !telegramLoginEnabled }"
        :title="!telegramLoginEnabled ? 'Вход через Telegram временно недоступен' : undefined"
        @click="handleAuth('telegram')"
        :disabled="loading || !telegramLoginEnabled"
      >
        <svg class="tg-logo" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
          <path d="M20.34 4.37a1 1 0 0 0-1.02-.14L3.64 10.3a1 1 0 0 0 .07 1.88l3.7 1.3 1.45 4.88a1 1 0 0 0 1.72.35l2.22-2.57 4.1 3.08a1 1 0 0 0 1.58-.55l3.03-13.3a1 1 0 0 0-.48-.99zM8.37 12.78l8.7-5.37-6.65 6.99-.26 1.6-.87-3.22-.92-.32z" />
        </svg>
        <span v-if="!loading || activePlatform !== 'telegram'">Войти через Telegram</span>
        <span v-else>Ожидание подтверждения в боте…</span>
      </button>
      <button class="tg-btn vk-btn" @click="handleAuth('vk')" :disabled="loading">
        <svg class="tg-logo" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <path d="M3 7.9c.13-.42.47-.65 1.03-.65h2.29c.5 0 .73.27.9.6 1.03 2.46 2.25 4.53 3.06 4.53.33 0 .47-.24.47-.76V8.35c-.05-.75-.22-1.02-.93-1.1V7h3.6c.53 0 .72.29.72.93v4.38c0 .47.2.64.33.64.81 0 2.79-2.1 3.94-4.5.2-.42.46-.6.97-.6h2.29c.62 0 .77.33.62.78-.3 1.37-3.34 5.72-3.32 5.72-.26.43-.37.62 0 1.06.26.34 1.1 1.02 1.66 1.67.76.86 1.35 1.59 1.5 2.1.16.5-.11.76-.67.76h-2.03c-.52 0-.75-.26-1.05-.57-.56-.58-1.08-1.22-1.64-1.22-.39 0-.49.23-.49.66v1.02c0 .43-.14.68-.56.68-2.68 0-5.64-1.66-7.85-4.74-1.66-2.35-2.99-5.16-3.34-6.32z" />
        </svg>
        <span v-if="!loading || activePlatform !== 'vk'">Войти через VK</span>
        <span v-else>Ожидание подтверждения в боте…</span>
      </button>
      <div v-if="message" class="tg-message" role="status">{{ message }}</div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useAuthStore } from '../stores/auth'
import api from '../api/axios'

const authStore = useAuthStore()
// Disabled by default during the outage; Vite reads this flag at build time.
const telegramLoginEnabled = import.meta.env.VITE_TELEGRAM_LOGIN_ENABLED === 'true'
const loading = ref(false)
const activePlatform = ref(null)
const message = ref('')

const displayName = computed(() => {
  const u = authStore.user
  if (!u) return ''
  return u.username || u.shortName || `${u.firstName || ''} ${u.lastName || ''}`.trim()
})

function logout() {
  authStore.logout()
}

async function handleAuth(platform) {
  if (loading.value || (platform === 'telegram' && !telegramLoginEnabled)) return
  activePlatform.value = platform
  loading.value = true
  message.value = `Открываем ${platform === 'vk' ? 'VK' : 'Telegram'}, ожидайте подтверждения…`
  try {
    await authStore.startDeeplink(platform)
    message.value = 'Авторизация успешна'

    // refresh user data
    try {
      const me = await api.get('/users/me/', { withCredentials: true })
      const udata = me.data?.data?.attributes
      if (udata) {
        authStore.user = {
          relationships: me.data?.data?.relationships,
          id: me.data?.data?.id || null,
          username: udata.username,
          firstName: udata.firstName,
          lastName: udata.lastName,
        }
      }
    } catch (e) {
      // ignore if already have user
    }
  } catch (err) {
    console.error(`${platform} deeplink auth failed`, err)
    message.value = err.response?.data?.message || err.message || 'Ошибка авторизации'
  } finally {
    loading.value = false
    setTimeout(() => { message.value = '' }, 5000)
  }
}
</script>

<style scoped>
.tg-auth {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  width: 100%;
  max-width: 360px;
  margin: 0 auto;
}

/* Logged in state */
.logged {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 16px 20px;
  border-radius: 16px;
  background: var(--color-bg-surface-subtle);
  backdrop-filter: var(--surface-backdrop);
  border: 1px solid var(--color-border-soft);
  box-shadow: var(--shadow-card);
  width: 100%;
  text-align: center;
}

.user-line {
  color: var(--color-text-secondary);
  font-size: 0.95rem;
}

.user-line strong {
  color: var(--color-success);
  font-weight: 700;
}

.tg-logout {
  background: var(--color-bg-surface-strong);
  border: 1px solid var(--color-border-soft);
  color: var(--color-text-muted);
  padding: 10px 20px;
  border-radius: 12px;
  cursor: pointer;
  font-weight: 600;
  font-size: 0.95rem;
  transition: all 0.18s ease;
  backdrop-filter: blur(8px);
}

.tg-logout:hover {
  background: var(--color-bg-hover);
  transform: translateY(-2px);
  box-shadow: 0 8px 24px var(--color-shadow);
}

/* Login button */
.auth-buttons {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  width: 100%;
}

.tg-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  background: var(--color-brand-telegram);
  color: var(--color-text-inverse);
  padding: 12px 24px;
  border: none;
  border-radius: 14px;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  width: 100%;
  max-width: 320px;
  transition: all 0.22s ease;
  box-shadow: var(--shadow-telegram);
}

.tg-btn:hover:not(:disabled) {
  transform: translateY(-3px);
  background: var(--color-brand-telegram-strong);
  box-shadow: var(--shadow-telegram-hover);
}

.tg-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
  transform: none;
  box-shadow: none;
}

.tg-btn-unavailable:disabled {
  background: var(--color-pill-bg);
  color: var(--color-text-secondary);
  border: 1px solid var(--color-border);
  opacity: 0.7;
}

.vk-btn {
  background: var(--color-brand-vk);
  box-shadow: 0 6px 20px color-mix(in srgb, var(--color-brand-vk) 24%, transparent);
}

.vk-btn:hover:not(:disabled) {
  background: color-mix(in srgb, var(--color-brand-vk) 88%, black);
  box-shadow: 0 12px 32px color-mix(in srgb, var(--color-brand-vk) 32%, transparent);
}

.tg-logo {
  flex-shrink: 0;
  width: 24px;
  height: 24px;
  fill: currentColor;       /* окрашивается в цвет текста кнопки */
}

.tg-message {
  color: var(--color-text-secondary);
  font-size: 0.88rem;
  text-align: center;
  max-width: 320px;
  line-height: 1.4;
}

/* Responsive */
@media (max-width: 480px) {
  .tg-btn {
    padding: 11px 20px;
    font-size: 0.96rem;
  }

  .tg-logo {
    width: 22px;
    height: 22px;
  }
}
</style>
