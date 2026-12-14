import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { compile, createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createNotificationSettings, fetchPages, notificationTypes, buildNotificationColumns } from '../src/api/notificationPreferences.js'

const account = (id, platform = 'vk') => ({ type: 'social-accounts', id, attributes: { platform, socialId: `social-${id}`, isBlocked: true } })
const pref = (id, accountId, type = 'schedule_updated', enabled = true) => ({ type: 'notification-preferences', id, attributes: { notificationType: type, channel: 'vk', enabled }, relationships: { socialAccount: { data: { type: 'social-accounts', id: accountId } } } })
function mock(accounts = [account('45')], preferences = [pref('123', '45')]) {
  const calls = []
  return {
    defaults: { baseURL: 'https://example.test/api/v1/' }, calls,
    async get(url) {
      calls.push(url)
      if (url === '/users/me/') return { data: { data: { id: '1', relationships: { accounts: { data: accounts.map(({ id, type }) => ({ id, type })) } } } } }
      return { data: { data: url.includes('social-accounts') ? accounts : preferences } }
    },
    async patch(...args) { calls.push(args); return { data: { data: { attributes: args[1].data.attributes } } } },
  }
}
for (const accounts of [[account('45')], [account('45'), account('46', 'telegram')], [account('45'), account('46')], []]) {
  test(`profile: ${accounts.map(a => a.attributes.platform).join(',') || 'empty'}`, async () => {
    const api = mock(accounts, accounts.flatMap(a => [pref(`s${a.id}`, a.id), pref(`l${a.id}`, a.id, 'lesson_upcoming', false)]).reverse())
    const settings = createNotificationSettings(api)
    const loading = settings.load('1')
    assert.equal(settings.state.loading, true)
    assert.equal(settings.state.preferences.length, 0)
    await loading
    assert.equal(settings.state.error, '')
    assert.deepEqual(settings.state.accounts.map(a => a.id), accounts.map(a => a.id))
    for (const a of accounts) {
      assert.equal(settings.preference(a.id, 'schedule_updated').enabled, true)
      assert.equal(settings.preference(a.id, 'lesson_upcoming').enabled, false)
    }
    assert.equal(api.calls.filter(c => c.includes('notification-preferences')).length, 1)
  })
}
test('pagination: query-only, absolute, link object', async () => {
  const api = mock(), urls = []
  api.get = async url => {
    urls.push(url)
    const page = urls.length
    return { data: { data: [pref(String(page), '45')], links: { next: page === 1 ? { href: '?page=2' } : page === 2 ? 'https://example.test/api/v1/notification-preferences/?page=3' : null } } }
  }
  assert.equal((await fetchPages(api, '/notification-preferences/')).length, 3)
  assert.equal(urls[1], 'https://example.test/api/v1/notification-preferences/?page=2')
})
test('independent PATCH, boolean, pending guard, rollback and retry', async () => {
  const api = mock([account('45'), account('46')], [pref('123', '45'), pref('124', '46')])
  const settings = createNotificationSettings(api)
  await settings.load('1')
  let fail
  const calls = []
  api.patch = (...args) => { calls.push(args); return new Promise((resolve, reject) => { fail = reject }) }
  const a = settings.preference('45', 'schedule_updated'), b = settings.preference('46', 'schedule_updated')
  await settings.save(a, 'false')
  assert.equal(calls.length, 0)
  const pending = settings.save(a, false)
  assert.equal(a.enabled, false)
  assert.equal(b.enabled, true)
  await settings.save(a, true)
  assert.equal(calls.length, 1)
  assert.deepEqual(calls[0], ['/notification-preferences/123/', { data: { type: 'notification-preferences', id: '123', attributes: { enabled: false } } }, { withCredentials: true, headers: { 'Content-Type': 'application/vnd.api+json', Accept: 'application/vnd.api+json' } }])
  fail(Error('offline'))
  await pending
  assert.equal(a.enabled, true)
  assert.ok(settings.state.errors['123'])
  api.patch = async () => ({ data: { data: { attributes: { enabled: false } } } })
  await settings.save(a, false)
  assert.equal(a.enabled, false)
  assert.equal(settings.state.errors['123'], undefined)
})
test('load error and retry', async () => {
  const api = mock(), get = api.get
  api.get = async () => { throw Error('offline') }
  const settings = createNotificationSettings(api)
  await settings.load('1')
  assert.ok(settings.state.error)
  assert.equal(settings.state.loading, false)
  api.get = get
  await settings.load('1')
  assert.equal(settings.state.error, '')
})
test('logout and user switch discard late responses', async () => {
  const api = mock(), settings = createNotificationSettings(api)
  await settings.load('1')
  let reject
  api.patch = () => new Promise((_, fail) => { reject = fail })
  const save = settings.save(settings.preference('45', 'schedule_updated'), false)
  settings.reset('2')
  reject(Error('late'))
  await save
  assert.deepEqual(settings.state.errors, {})
  assert.equal(settings.state.preferences.length, 0)
  let resolve
  api.get = () => new Promise(done => { resolve = done })
  const load = settings.load('1')
  settings.reset()
  resolve({ data: { data: { id: '2' } } })
  await load
  assert.equal(settings.state.owner, null)
  assert.equal(settings.state.error, '')
  assert.deepEqual(settings.state.accounts, [])
})
test('missing records, unknown types/platforms, unrelated accounts, refresh', async () => {
  const api = mock([account('45', 'future')], [pref('123', '45', 'future_type'), pref('999', '99')])
  const settings = createNotificationSettings(api)
  await settings.load('1')
  assert.equal(settings.preference('45', 'schedule_updated'), undefined)
  assert.equal(settings.preference('99', 'schedule_updated'), undefined)
  assert.equal(settings.state.accounts[0].attributes.platform, 'future')
  api.get = mock([], []).get
  await settings.load('1')
  assert.deepEqual(settings.state.accounts, [])
  assert.deepEqual(settings.state.preferences, [])
})
test('no obsolete flags in active client', () => {
  function check(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = `${dir}/${entry.name}`
      if (entry.isDirectory()) check(path)
      else if (/\.(js|vue)$/.test(path)) assert.doesNotMatch(readFileSync(path, 'utf8'), /notifyScheduleUpdates|notifyUpcomingLessons|notify_schedule_updates|notify_upcoming_lessons|notifications\.value/, path)
    }
  }
  check(fileURLToPath(new URL('../src', import.meta.url)))
})

const profileSource = readFileSync(new URL('../src/views/ProfileView.vue', import.meta.url), 'utf8')
const panel = profileSource.match(/<section class="panel notify-panel">[\s\S]*?<\/section>/)[0]
const renderPanel = compile(panel)
async function renderSettings(settings) {
  return renderToString(createSSRApp({
    render: renderPanel,
    setup: () => ({ settings, notificationTypes, loadSocialAccounts() {}, platformLabel: p => p,
      socialAccounts: settings.state.accounts.map(a => ({ id: a.id, platform: a.attributes.platform, displayId: a.attributes.socialId })),
      notificationColumns: buildNotificationColumns(settings.state.accounts.map(a => ({ id: a.id, platform: a.attributes.platform, displayId: a.attributes.socialId }))),
      platformLetter: p => p[0],
    }),
  }))
}
test('profile table renders each account separately, missing/empty/loading/error states', async () => {
  for (const accounts of [[account('45')], [account('45'), account('46', 'telegram')], [account('45'), account('46')], []]) {
    const settings = createNotificationSettings(mock(accounts, accounts.map(a => pref(`s${a.id}`, a.id))))
    await settings.load('1')
    const html = await renderSettings(settings)
    assert.equal((html.match(/type="checkbox"/g) || []).length, accounts.length)
    for (const a of accounts) {
      if (accounts.filter(other => other.attributes.platform === a.attributes.platform).length > 1) assert.ok(html.includes(`social-${a.id}`))
      assert.ok(!html.includes(`#${a.id}`))
    }
    const columns = Math.max(1, accounts.filter(a => a.attributes.platform === 'vk').length) + Math.max(1, accounts.filter(a => a.attributes.platform === 'telegram').length)
    assert.equal((html.match(/class="notification-platform"/g) || []).length, columns)
    assert.ok(!html.includes('Не подключён'))
    if (accounts.length) assert.ok(html.includes('Недоступно'))
    else assert.ok(html.includes('Нет связанных аккаунтов'))
  }
  const settings = createNotificationSettings(mock())
  settings.state.loading = true
  assert.ok((await renderSettings(settings)).includes('Загрузка настроек'))
  settings.state.loading = false
  settings.state.error = 'Ошибка загрузки'
  const html = await renderSettings(settings)
  assert.ok(html.includes('Ошибка загрузки'))
  assert.ok(html.includes('Повторить'))
  assert.ok(!html.includes('type="checkbox"'))
})
