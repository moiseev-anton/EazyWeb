import { reactive } from 'vue'

export const notificationTypes = [
  { type: 'schedule_updated', label: 'Изменения расписания' },
  { type: 'lesson_upcoming', label: 'Напоминания о занятиях' },
]
const headers = { 'Content-Type': 'application/vnd.api+json', Accept: 'application/vnd.api+json' }

// Empty platform columns are presentation only: they never represent API records.
export function buildNotificationColumns(accounts) {
  const platforms = [...new Set(['telegram', 'vk', ...accounts.map(account => account.platform)])]
  return platforms.flatMap(platform => {
    const matches = accounts.filter(account => account.platform === platform)
    if (!matches.length) return [{ key: `missing-${platform}`, platform, connected: false, caption: '' }]
    return matches.map((account, index) => {
      const name = account.displayId && account.displayId !== '—' ? account.displayId : 'Аккаунт'
      const duplicate = matches.filter(other => other.displayId === account.displayId).length > 1
      const caption = matches.length > 1 ? `${name}${duplicate ? ` (${index + 1})` : ''}` : ''
      return { ...account, key: account.id, connected: true, caption }
    })
  })
}

export async function fetchPages(api, path) {
  const base = new URL(api.defaults?.baseURL || '/', globalThis.location?.origin || 'http://localhost')
  let url = new URL(base.href.replace(/\/?$/, '/') + path.replace(/^\//, ''))
  const seen = new Set()
  const items = []
  while (url) {
    if (url.origin !== base.origin || seen.has(url.href)) throw new Error('Invalid pagination link')
    seen.add(url.href)
    const response = await api.get(url.href, { withCredentials: true, headers })
    if (!Array.isArray(response.data?.data)) throw new Error('Invalid resource list')
    items.push(...response.data.data)
    const next = response.data.links?.next
    const href = typeof next === 'string' ? next : next?.href
    url = href ? new URL(href, url) : null
  }
  return items
}

/** @typedef {{id: string, socialAccountId: string, notificationType: string, enabled: boolean}} NotificationPreference */
export function createNotificationSettings(api) {
  const state = reactive({ owner: null, accounts: [], preferences: [], loading: false, error: '', pending: {}, errors: {} })
  let generation = 0
  function reset(owner = null) {
    generation++
    Object.assign(state, { owner, accounts: [], preferences: [], loading: false, error: '', pending: {}, errors: {} })
  }
  async function load(owner) {
    reset(owner)
    if (!owner) return
    const current = generation
    state.loading = true
    try {
      const response = await api.get('/users/me/', { withCredentials: true })
      if (current !== generation) return
      if (String(response.data?.data?.id) !== String(owner)) throw new Error('Profile changed')
      const relationship = response.data.data.relationships?.accounts
      if (!Array.isArray(relationship?.data)) throw new Error('Missing accounts relationship')
      const ids = new Set(relationship.data.map(account => String(account.id)))
      const included = response.data.included || []
      const accounts = included.filter(item => item.type === 'social-accounts' && ids.has(String(item.id)))
      const [resources, preferences] = await Promise.all([
        accounts.length === ids.size ? Promise.resolve(accounts) : fetchPages(api, '/social-accounts/'),
        fetchPages(api, '/notification-preferences/'),
      ])
      if (current !== generation) return
      state.accounts = resources.filter(item => ids.has(String(item.id)))
      if (state.accounts.length !== ids.size) throw new Error('Missing account data')
      state.preferences = preferences.map(item => ({
        id: String(item.id),
        socialAccountId: String(item.relationships?.socialAccount?.data?.id ?? ''),
        notificationType: item.attributes?.notificationType,
        enabled: item.attributes?.enabled,
      })).filter(item => ids.has(item.socialAccountId) && typeof item.enabled === 'boolean')
    } catch (error) {
      if (current !== generation) return
      state.accounts = []
      state.preferences = []
      state.error = 'Не удалось загрузить аккаунты и настройки уведомлений'
    } finally {
      if (current === generation) state.loading = false
    }
  }
  function preference(accountId, type) {
    return state.preferences.find(item => item.socialAccountId === String(accountId) && item.notificationType === type)
  }
  async function save(item, enabled) {
    if (!state.owner || state.loading || !state.preferences.includes(item) || state.pending[item.id] || typeof enabled !== 'boolean') return
    const current = generation
    const previous = item.enabled
    state.pending[item.id] = true
    delete state.errors[item.id]
    item.enabled = enabled
    try {
      const response = await api.patch(`/notification-preferences/${encodeURIComponent(item.id)}/`, {
        data: { type: 'notification-preferences', id: item.id, attributes: { enabled } },
      }, { withCredentials: true, headers })
      if (current !== generation) return
      const actual = response.data?.data?.attributes?.enabled
      if (typeof actual === 'boolean') item.enabled = actual
    } catch (error) {
      if (current !== generation) return
      item.enabled = previous
      state.errors[item.id] = 'Не удалось сохранить. Попробуйте снова.'
    } finally {
      if (current === generation) delete state.pending[item.id]
    }
  }
  return { state, load, reset, preference, save }
}
