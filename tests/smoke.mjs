import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { start } from './fixture.mjs'
const server = await start(),
  origin = server.origin
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || 'msedge',
  headless: true,
  args: [
    '--use-fake-ui-for-media-stream',
    '--use-fake-device-for-media-stream',
    '--auto-select-desktop-capture-source=Entire screen',
  ],
})
const errors = []
async function openPage() {
  const p = await browser.newPage({ viewport: { width: 1366, height: 800 } })
  p.on('pageerror', (e) => {
    console.log('Page error', e.message)
    errors.push(e.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 160))
  })
  p.setDefaultTimeout(5200)
  return p
}
const page = await openPage(),
  other = await openPage()
const l = (s) => page.locator(s)
const text = (s) => page.getByText(s, { exact: true })
const button = (name, p = page) => p.getByRole('button', { name, exact: true })
const click = async (s) => l(s).first().click()
const go = async (path, target = '.page', p = page) => {
  await p.goto(origin + '#' + path)
  await p.locator(target).first().waitFor()
}
const send = async (p, value) => {
  const input = p.locator('.composer input[aria-label=Message]:visible').last()
  await input.fill(value)
  await input.press('Enter')
}
let failed = 0
async function test(name, fn) {
  if (process.env.FILTER && !new RegExp(process.env.FILTER).test(name)) return
  try {
    await fn()
    console.log('PASS', name)
  } catch (e) {
    failed++
    console.log(
      'FAIL',
      name,
      page.url(),
      e.message.slice(0, 420),
      (
        await l('body')
          .innerText()
          .catch(() => '')
      ).slice(-260),
    )
    for (const p of [page, other]) {
      if (await p.locator('.end-call').count())
        await p
          .locator('.end-call')
          .first()
          .click()
          .catch(() => {})
    }
    await page.reload().catch(() => {})
  }
}
try {
  await test('Two people, messages, edit, quote, reaction, image, reload', async () => {
    await go('/live', '.live-page')
    await go('/live', '.live-page', other)
    await go('/friends?view=Add%20friend', '.friends-page')
    await button('Add').first().click()
    await go('/friends?view=Requests', '.friends-page', other)
    await button('Accept', other).click()
    await go('/friends', '.friends-page')
    await click('.directory-actions button')
    await send(page, 'Before edit')
    await l('.bubble').filter({ hasText: 'Before edit' }).waitFor()
    await go('/messages', '.direct-chat', other)
    await other.locator('.bubble').getByText('Before edit', { exact: true }).waitFor()
    await click('.message-more')
    await button('Edit').click()
    await send(page, 'After edit')
    await other.locator('.bubble').getByText('After edit', { exact: true }).waitFor()
    await other.locator('.message-more').first().click()
    await button('Reply', other).click()
    await send(other, 'A reply')
    await l('blockquote').waitFor()
    await l('.message-more').last().click()
    await button('React').click()
    await click('.message-menu button')
    await other.locator('.reaction-list button').waitFor()
    await l('.composer input[type=file]').setInputFiles('public/surge.png')
    await send(page, 'Image upload')
    await other.locator('.chat-picture').evaluate((img) => img.decode())
    await page.reload()
    await l('.chat-picture').waitFor()
    await page.keyboard.press('Control+k')
    await l('.dialog-search').waitFor()
    await page.keyboard.press('Escape')
  })
  await test('Far left lounge shortcuts stay above Games and Discover', async () => {
    await go('/friends', '.friends-page')
    const keys = () =>
      l('.rail-scroll > .rail-btn').evaluateAll((nodes) => nodes.map((n) => n.getAttribute('aria-label')))
    const starters = ['Arcade Club', 'Pit Lane', 'Study Café']
    assert.deepEqual(await keys(), ['Surge', ...starters, 'Add server', 'Games', 'Discover'])
    assert.equal(await l('.rail-starter svg').count(), starters.length)
    await l('.rail-starter[title="Arcade Club"]').click()
    await l('.lounge-page').waitFor()
    assert.equal(await l('.live-call').count(), 0)
    assert.match(page.url(), /\/chat$/)
    assert.deepEqual(await l('.channel-group .kicker button[aria-expanded]').allTextContents(), [
      'Text channels',
      'Forums',
      'Voice chats',
    ])
    const icons = await l('.channel-group .kicker .row svg:first-child').evaluateAll((xs) =>
      xs.map((x) => x.outerHTML),
    )
    assert.equal(new Set(icons).size, 3)
    await send(page, 'Text before voice')
    await button('Join voice').click()
    await l('.live-call h2').filter({ hasText: 'Arcade Club' }).waitFor()
    await button('Minimise').click()
    await l('.rail-starter[title="Pit Lane"]').click()
    await l('.lounge-banner h2').filter({ hasText: 'Pit Lane' }).waitFor()
    assert.equal(await l('.mini-call strong').innerText(), 'Arcade Club')
    assert.equal(await text('Text before voice').count(), 0)
    await button('Disconnect call').click()
    await l('.rail-starter[title="Arcade Club"]').click()
    await text('Text before voice').waitFor()
    await page.reload()
    await text('Text before voice').waitFor()
    await l('.rail-brand').click()
    await l('.wordmark').click()
    for (const name of ['City Lights', 'Night Owls']) {
      await button('Create lounge').click()
      await l('.dialog input').first().fill(name)
      await l('.dialog .primary').click()
      await l('.lounge-banner h2').filter({ hasText: name }).waitFor()
      assert.equal(await l('.live-call').count(), 0)
      await go('/live', '.live-page')
    }
    await page.reload()
    await l('.rail-room[title="Night Owls"]').waitFor()
    assert.deepEqual(await keys(), [
      'Surge',
      'City Lights',
      'Night Owls',
      ...starters,
      'Add server',
      'Games',
      'Discover',
    ])
    await page.setViewportSize({ width: 390, height: 800 })
    await button('Open navigation').click()
    await l('.rail-room[title="Night Owls"]').click()
    await l('.drawer-open').waitFor({ state: 'detached' })
    await l('.lounge-page').waitFor()
    await send(page, 'Phone message')
    await text('Phone message').waitFor()
    await button('Open navigation').click()
    await l('.channel').filter({ hasText: 'discussions' }).click()
    await l('.forum-feed').waitFor()
    assert.equal(await l('.live-call').count(), 0)
    await button('Join voice').click()
    await button('Disconnect call').click()
    await l('.live-call').waitFor({ state: 'hidden' })
    await go('/live', '.live-page')
    for (const name of ['City Lights', 'Night Owls']) {
      await button('Leave ' + name).click()
      await button('Leave lounge').click()
      await l('.dialog').waitFor({ state: 'detached' })
    }
    await l('.rail-room:not(.rail-starter)').waitFor({ state: 'detached' })
    await page.setViewportSize({ width: 1366, height: 800 })
  })
  await test('Lounge text, forums and private invitations without a call', async () => {
    await go('/friends', '.friends-page')
    await l('.rail-starter[title="Study Café"]').click()
    await l('.lounge-page .chat-head').getByLabel('Invite friends').click()
    const link = await page.getByLabel('Invite link', { exact: true }).inputValue()
    await page.keyboard.press('Escape')
    await other.goto(link)
    await button('Join lounge', other).click()
    await other.locator('.lounge-page').waitFor()
    assert.equal(await other.locator('.live-call').count(), 0)
    await send(page, 'Study group check')
    await other.getByText('Study group check', { exact: true }).waitFor()
    await send(other, 'Message received')
    await text('Message received').waitFor()
    const add = async (kind, name) => {
      await button('Create ' + kind).click()
      await l('.dialog input').first().fill(name)
      await l('.dialog .primary').click()
      await l('.dialog').waitFor({ state: 'detached' })
      await other.locator('.channel').filter({ hasText: name }).waitFor()
      await other.locator('.channel').filter({ hasText: name }).click()
    }
    await add('text channel', 'launches')
    assert.equal(await other.getByText('Study group check').count(), 0)
    assert.equal(await button('Create text channel', other).count(), 0)
    await send(page, 'Launch time')
    await other.getByText('Launch time').waitFor()
    await add('forum', 'space-photos')
    await l('.forum-feed').waitFor()
    await button('New post').click()
    await send(page, 'Favourite planet?')
    await other.getByText('Favourite planet?', { exact: true }).click()
    await other.locator('.thread-root').waitFor()
    await send(other, 'Saturn')
    await l('.reaction-list').getByText('1 reply').click()
    await text('Saturn').waitFor()
    await button('Back to forum').click()
    await page.reload()
    await l('.reaction-list').getByText('1 reply').click()
    await text('Saturn').waitFor()
    await l('.channel').filter({ hasText: 'general' }).click()
    assert.equal(await text('Saturn').count(), 0)
    await text('Message received').waitFor()
    await other.locator('.channel').filter({ hasText: 'announcements' }).click()
    await other.getByText(/permission to post/).waitFor()
    await l('.channel').filter({ hasText: 'announcements' }).click()
    await send(page, 'Countdown')
    await other.getByText('Countdown', { exact: true }).waitFor()
    await button('Create voice chat').click()
    await l('.dialog input').first().fill('Apollo')
    await l('.dialog .primary').click()
    await l('.channel.voice').filter({ hasText: 'Apollo' }).click()
    await l('.live-call h2').filter({ hasText: 'Apollo' }).waitFor()
    await button('Disconnect call').click()
    await l('.live-call').waitFor({ state: 'hidden' })
  })
  await test('Server invitation, channel creation, member permissions and voice', async () => {
    await go('/live', '.live-page')
    await button('Add server').click()
    await page.getByPlaceholder('My community').fill('Friends Club')
    await button('Create server').click()
    await l('.server-page').waitFor()
    assert.equal(await l('.rail-scroll .rail-btn').nth(1).getAttribute('aria-label'), 'Friends Club')
    await button('Invite friends').first().click()
    const link = await page.getByLabel('Invite link', { exact: true }).inputValue()
    await other.goto(link)
    await button('Accept invitation', other).click()
    await other.locator('.server-page').waitFor()
    await page.keyboard.press('Escape')
    await button('Create channel').first().click()
    await l('.dialog input').first().fill('weekend')
    await l('.dialog .primary').click()
    await l('.server-page .chat-head').filter({ hasText: 'weekend' }).waitFor()
    await send(page, 'Channel message')
    await other.locator('.channel').filter({ hasText: 'weekend' }).click()
    await other.getByText('Channel message', { exact: true }).waitFor()
    await click('.channel.voice')
    await l('.live-call').waitFor()
    await button('Disconnect call').click()
    await l('.live-call').waitFor({ state: 'hidden' })
  })
  await test('Live lounge, WebRTC and activity switching', async () => {
    await go('/live', '.live-page')
    await button('Create lounge').click()
    await l('.dialog input').first().fill('Rooftop crew')
    await page.getByRole('switch', { name: 'Start a voice call' }).click()
    await l('.dialog .primary').click()
    await l('.live-call').waitFor()
    await button('Invite friends').last().click()
    await l('.call-pop .avatar').first().click()
    await button('Close menu').click()
    await other.setViewportSize({ width: 390, height: 844 })
    await go('/discover', '.discover-page', other)
    assert.equal(await other.locator('.discover-grid article').count(), 0)
    await go('/live', '.live-page', other)
    await other.locator('.live-line').filter({ hasText: 'Rooftop crew' }).click()
    await button('Join voice', other).click()
    await l('.seat').nth(1).waitFor()
    await button('Turn on camera').click()
    await other.locator('.seat video').first().waitFor({ timeout: 8500 })
    await other.waitForFunction(() => document.querySelector('.seat video')?.videoWidth > 0, null, {
      timeout: 12000,
    })
    await button('Unmute microphone').click()
    await other.locator('.remote-audio video').waitFor({ state: 'attached', timeout: 12000 })
    await button('Toggle chat').click()
    await button('Toggle chat', other).click()
    await send(page, 'Still together')
    await other.locator('.call-chat .bubble').waitFor()
    await button('Toggle chat').click()
    await button('Toggle chat', other).click()
    await button('Activities').click()
    await l('.activity-menu').getByText('Screen Share').click()
    await button('Stop sharing').waitFor()
    await other.locator('.stage-wrap video').waitFor()
    await button('Stop sharing').click()
    await button('Activities').click()
    await l('.activity-menu').getByText('Whiteboard').click()
    await l('.board').waitFor()
    await button('Activities').click()
    await l('.activity-menu').getByText('Watch Together').click()
    await l('.call .party-input').waitFor()
    await l('.call .services button').nth(1).click()
    await l('.call input[type=url]').fill('https://www.netflix.com/watch/1')
    await button('Start watching').click()
    await l('.watch-stage').waitFor()
    await button('Activities').click()
    await l('.activity-menu').getByText('Online Games').click()
    await l('.game-library').waitFor()
    await l('.mini-call').waitFor()
    await button('Expand call').click()
    await button('Activities').click()
    await l('.activity-menu').getByText('Local Games').click()
    await l('.modes').waitFor()
    await button('Disconnect call').click()
    await button('Disconnect call', other).click()
    await other.locator('.live-call').waitFor({ state: 'hidden' })
  })
  await test('Phone game room, code, QR, private cards', async () => {
    await go('/games?tab=Local', '.modes')
    await button('Create Chroma room').click()
    await l('.invite-code svg').first().waitFor()
    const code = await l('.invite-code h2').innerText()
    await go('/games?tab=Local', '.modes', other)
    await other.getByLabel('Room code').fill(code)
    await button('Join room', other).click()
    await button('Start game').click()
    await other.locator('.hand').waitFor()
    assert.equal(await l('.hand button').count(), 5)
    const actor = (await button('Draw & pass').isEnabled()) ? page : other
    await button('Draw & pass', actor).click()
    await actor.locator('.hand button').nth(5).waitFor()
    await button('End room').click()
    await l('.modes').waitFor()
  })
  await test('Compass, public lounge search, join and disappearance', async () => {
    await go('/friends', '.friends-page')
    await l('.rail-discover').click()
    await button('Start public lounge').click()
    await l('.dialog input').first().fill('Daybreak')
    await page.getByRole('switch', { name: 'Start a voice call' }).click()
    await l('.dialog .primary').click()
    await l('.live-call').waitFor()
    await go('/discover', '.discover-page', other)
    await other.locator('.discover-grid article').waitFor()
    assert.equal(await other.locator('.rail-room[title*="Daybreak"]').count(), 0)
    const filter = other.getByPlaceholder('Search public lounges or hosts')
    await filter.fill('zzz')
    await other.getByText('No matching lounges').waitFor()
    await filter.fill('day')
    await button('Join lounge', other).click()
    await other.locator('.rail-room[title="Daybreak"]').waitFor({ state: 'attached' })
    await button('Join voice', other).click()
    await l('.seat').nth(1).waitFor()
    await button('Disconnect call', other).click()
    await button('Disconnect call').click()
    await l('.live-call').waitFor({ state: 'hidden' })
    await go('/discover', '.discover-page')
    await l('.discover-grid article').waitFor({ state: 'hidden' })
  })
  await test('Navigation, final price and responsive layout', async () => {
    await go('/', '.live-page')
    const menuPaths = () => l('.nav-links a').evaluateAll((items) => items.map((a) => a.hash))
    const expected = ['#/friends', '#/messages', '#/watch', '#/shock', '#/study', '#/connect']
    assert.deepEqual(await menuPaths(), expected)
    assert.equal(await l('.nav-links .soon').count(), 2)
    await l('.nav-links a[href="#/messages"]').click()
    await l('.dm-navigation').waitFor()
    assert.deepEqual(await menuPaths(), expected)
    await l('.rail-games').click()
    await l('.game-library').waitFor()
    assert.match(page.url(), /#\/games/)
    assert.equal(await l('.top h1').innerText(), 'Games')
    await page.setViewportSize({ width: 390, height: 800 })
    await l('.bottom-nav a[href="#/live"]').click()
    await l('.live-page').waitFor()
    await l('.bottom-nav a[href="#/games"]').click()
    await l('.game-library').waitFor()
    for (const w of [1366, 768, 360]) {
      await page.setViewportSize({ width: w, height: 800 })
      for (const path of [
        '/live',
        '/discover',
        '/friends',
        '/friends?view=Add%20friend',
        '/messages',
        '/watch',
        '/games',
        '/games?tab=Local',
        '/shock',
        '/study',
        '/connect',
        '/profile/0',
        '/settings',
      ]) {
        await page.evaluate((x) => (location.hash = x), path)
        await page.waitForTimeout(240)
        const result = await page.evaluate(() => ({
          body: document.body.innerText,
          title: document.title,
          bad: [
            ...document.querySelectorAll(
              '.app,.workbody,.content,.page,.top,.game-top,.plan-bar,.study-preview,.watch-layout',
            ),
          ]
            .filter((e) => e.scrollWidth > e.clientWidth + 4)
            .map((e) => e.className + ' ' + e.scrollWidth + '>' + e.clientWidth),
        }))
        if (result.bad.length) {
          console.log(path, w, result.bad)
          failed++
        }
        assert.match(result.title, /Surge$/)
        assert.doesNotMatch(result.body, /\b(?:DEMO|GameVault|Ricochet)\b|₹(?:399|49|4,788|4,900)\b/i)
        if (path === '/shock') assert.match(result.body, /₹299/)
      }
    }
    await page.setViewportSize({ width: 1366, height: 800 })
  })
  await test('Upgrade preview and management', async () => {
    await page.setViewportSize({ width: 1366, height: 800 })
    await go('/shock', '.shock-page')
    await button('Try Shock free').click()
    await button('My perks').click()
    await page.getByLabel('App theme').selectOption('Aurora')
    await l('html[data-theme=Aurora]').waitFor()
    await button('Upload a custom banner').click()
    await l('input[aria-label="Profile banner"]').setInputFiles('public/scenes/city.jpg')
    await button('Use banner').click()
    await button('Save changes').click()
    await button('Manage uploaded banner').waitFor()
    await go('/profile/0', '.profile .profile-band.has-image')
    assert.match(
      await l('.profile .profile-band').evaluate((el) => el.style.backgroundImage),
      /profile-images/,
    )
    await go('/shock', '.shock-page')
    await button('Manage plan').click()
    await button('End preview').click()
    await button('Try Shock free').waitFor()
  })
  for (let id = 0; id < 8; id++)
    await test('Local game ' + id, async () => {
      await go('/games/' + id, '.lobby-cover')
      await button('Play locally').click()
      await l(
        ['.chess', '.tic', '.playing', '.answers', '.playing input', '.connect', '.memory', '.road'][id],
      )
        .first()
        .waitFor()
      if (id === 0) {
        await click('[title=e2]')
        await click('[title=e4]')
        await text('Black to move').waitFor()
      }
      if (id === 1 || id === 5) {
        const slots = l('.slot')
        for (const n of id === 1 ? [0, 3, 1, 4, 2] : [0, 1, 0, 1, 0, 1, 0]) await slots.nth(n).click()
        await text(id === 1 ? 'X wins!' : 'Purple wins!').waitFor()
      }
      if (id === 2) {
        await button('Reveal word to artist').click()
        await button('Hide word and pass device').click()
        await button('Give up').click()
      }
      if (id === 3) {
        for (let j = 0; j < 5; j++) {
          await click('.answers button')
          await button('Next').click()
        }
        await l('.playing h2').filter({ hasText: 'Final score' }).waitFor()
      }
      if (id === 4) await button('Give up').click()
      if (id === 6) {
        await button('Card 1').click()
        await button('Card 2').click()
        await l('.playing h2').filter({ hasText: '1 turn' }).waitFor()
      }
      if (id === 7) {
        await button('Drive').click()
        await page.keyboard.press('ArrowLeft')
        await page.waitForTimeout(650)
        assert.ok((await l('.road svg').count()) > 1)
      }
    })
  await test('Profile picture upload, live privacy, profile actions and mobile editing', async () => {
    const owner = await openPage(),
      viewer = await openPage()
    try {
      await go('/friends', '.friends-page', owner)
      await go('/friends?view=Add%20friend', '.friends-page', viewer)
      const photo = owner.locator('.profile-trigger img')
      const file = owner.locator('input[aria-label="Profile picture"]')
      const edit = async () => {
        await button('Account menu', owner).click()
        await button('Edit profile', owner).click()
      }
      const save = async () => {
        await button('Save changes', owner).click()
        await owner.locator('.dialog-edit').waitFor({ state: 'hidden' })
      }
      const row = viewer.locator('.directory-row').filter({ hasText: 'Nova Sky' })
      const image = row.locator('.avatar img')
      await edit()
      await owner.getByLabel('Display name').fill('Nova Sky')
      await owner.getByLabel('Username', { exact: true }).fill('nova_sky')
      await file.setInputFiles({
        name: 'invalid.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from('test'),
      })
      await owner.locator('.dialog-edit [role=alert]').waitFor()
      await file.setInputFiles('public/surge.png')
      await owner.locator('.image-crop canvas').press('Escape')
      await button('Upload photo', owner).waitFor()
      await file.setInputFiles('public/surge.png')
      await owner.getByLabel('Zoom', { exact: true }).fill('1.25')
      await owner.locator('.image-crop canvas').press('ArrowLeft')
      await button('Use photo', owner).click()
      assert.equal(await owner.getByLabel('Who can see my profile images').inputValue(), 'Friends only')
      await save()
      await photo.evaluate((img) => img.decode())
      await owner.reload()
      assert.equal(
        await photo.evaluate(async (img) => {
          await img.decode()
          return img.naturalWidth
        }),
        384,
      )
      await row.waitFor()
      assert.equal(await image.count(), 0)
      await row.locator('.directory-person').click()
      await viewer.locator('.mini-profile').getByRole('button', { name: 'Add friend' }).click()
      await button('Cancel request', viewer).first().waitFor()
      await viewer.keyboard.press('Escape')
      await go('/friends?view=Requests', '.friends-page', owner)
      await owner.locator('.directory-person').first().click()
      await owner.locator('.mini-profile').getByRole('button', { name: 'Accept' }).click()
      await owner.locator('.mini-profile [aria-label="Message"]').waitFor()
      await owner.keyboard.press('Escape')
      await go('/friends?view=All%20friends', '.friends-page', viewer)
      await image.evaluate((img) => img.decode())
      const src = await photo.getAttribute('src')
      const checkIdentity = async (p, selector) => {
        const box = p.locator(selector)
        await box.getByText('Nova Sky', { exact: true }).waitFor()
        const img = box.locator('.avatar img')
        await img.evaluate((node) => node.decode())
        assert.equal(await img.getAttribute('src'), src)
        assert.ok(
          await img.evaluate(
            (node) =>
              getComputedStyle(node).borderRadius === '50%' && node.clientWidth === node.clientHeight,
          ),
        )
      }
      for (const selector of ['.profile-trigger', '.self']) {
        await checkIdentity(owner, selector)
        await owner.locator(selector).getByText('@nova_sky', { exact: true }).waitFor()
      }
      await go('/friends?view=All%20friends', '.friends-page', owner)
      await owner.locator('.directory-actions button').first().click()
      await send(owner, 'A personal message')
      await checkIdentity(owner, '.direct-chat .outgoing')
      await go('/messages', '.direct-chat', viewer)
      await checkIdentity(viewer, '.direct-chat .message')
      await go('/friends?view=All%20friends', '.friends-page', viewer)
      await owner.locator('.rail-starter[title="Arcade Club"]').click()
      await owner.locator('.lounge-page').waitFor()
      await checkIdentity(owner, '.panel-scroll .person')
      await send(owner, 'A lounge message')
      await checkIdentity(owner, '.lounge-page .outgoing')
      await owner.locator('.channel').filter({ hasText: 'discussions' }).click()
      await owner.locator('.forum-feed').waitFor()
      await send(owner, 'A discussion')
      await owner.locator('.topic-title').click()
      await checkIdentity(owner, '.thread-root')
      await owner.setViewportSize({ width: 360, height: 720 })
      await send(owner, 'A mobile reply')
      await checkIdentity(owner, '.lounge-page .outgoing')
      await button('Join voice', owner).click()
      await owner.locator('.live-call .seat .avatar img').evaluate((img) => img.decode())
      await owner.locator('.live-call .seat').getByText('Nova Sky', { exact: true }).waitFor()
      await button('Disconnect call', owner).click()
      await owner.locator('.live-call').waitFor({ state: 'hidden' })
      await go('/games?tab=Local', '.modes', owner)
      await button('Create Chroma room', owner).click()
      await checkIdentity(owner, '.roster')
      await button('End room', owner).click()
      await owner.locator('.modes').waitFor()
      await owner.setViewportSize({ width: 1366, height: 800 })
      await go('/settings', '.settings', owner)
      await checkIdentity(owner, '.settings-body')
      await button('Privacy and safety', owner).click()
      await owner.getByLabel('Who can see my profile images').selectOption('Only me')
      await image.waitFor({ state: 'detached' })
      assert.equal(await row.locator('.avatar').innerText(), 'NS')
      await go('/profile/0', '.profile-body', owner)
      await owner.setViewportSize({ width: 375, height: 680 })
      await button('Edit profile picture', owner).click()
      await file.setInputFiles('public/scenes/city.jpg')
      await button('Use photo', owner).click()
      assert.ok(await owner.locator('.profile-fields').evaluate((el) => el.scrollWidth <= el.clientWidth))
      await owner.getByLabel('Who can see my profile images').selectOption('Everyone on Surge')
      await save()
      await image.evaluate((img) => img.decode())
      await button('Edit profile picture', owner).click()
      await button('Remove photo', owner).click()
      await save()
      await image.waitFor({ state: 'detached' })
      await owner.reload()
      await owner.locator('.profile-body .avatar').waitFor()
      assert.equal(await owner.locator('.profile-body .avatar').innerText(), 'NS')
    } finally {
      await owner.close()
      await viewer.close()
    }
  })
  await test('Save a guest account, log out, sign in and inspect the earlier archive', async () => {
    await go('/live', '.live-page')
    await button('Account menu').click()
    await button('Edit profile').click()
    await page.getByLabel('Display name').fill('Guest with a name')
    await l('input[aria-label="Profile picture"]').setInputFiles('public/surge.png')
    await button('Use photo').click()
    await button('Save changes').click()
    await l('.profile-trigger img').waitFor()
    await go('/register', '.auth')
    const fill = async () => {
      await l('.auth input[autocomplete=username]').fill('surge_tester')
      await l('.auth input[type=password]').fill('surge-qa-only-1138')
    }
    await fill()
    await button('Create account').click()
    await l('.live-page').waitFor()
    await button('Account menu').click()
    await l('.dialog').getByText('Log out', { exact: true }).click()
    await l('.auth').waitFor()
    await page.waitForTimeout(300)
    await fill()
    await button('Sign in').click()
    await l('.live-page').waitFor()
    await l('.profile-trigger [aria-label="Guest with a name"] img').evaluate((img) => img.decode())
    await page.evaluate(() =>
      localStorage.setItem(
        'ricochet.local.v1',
        JSON.stringify({
          me: { name: 'Old profile' },
          messages: { abc: [{ id: 'entry', user: 0, text: 'Old device chat' }] },
        }),
      ),
    )
    await go('/settings', '.settings')
    await button('Data and storage').click()
    await l('.settings summary').click()
    await page.getByLabel('Archived conversation').selectOption('abc')
    await l('.settings').getByText('Old device chat', { exact: false }).waitFor()
  })
  await test('All joined servers have direct shortcuts, including on a short mobile screen', async () => {
    await page.setViewportSize({ width: 1366, height: 800 })
    await go('/live', '.live-page')
    const names = ['Alpine', 'Book Club', 'Cosmos', 'Dance', 'Echo Park', 'Finals', 'Guild']
    for (const name of names) {
      await button('Add server').click()
      await page.getByPlaceholder('My community').fill(name)
      await button('Create server').click()
      await l('.rail-server.selected[title="' + name + '"]').waitFor()
    }
    await l('.rail-games').click()
    await l('.game-library').waitFor()
    await page.reload()
    await l('.rail-server[title="Guild"]').waitFor()
    assert.deepEqual(
      (await l('.rail-server').evaluateAll((nodes) => nodes.map((n) => n.title))).slice(-7),
      names,
    )
    assert.equal(await l('[aria-label="Server folder"]').count(), 0)
    assert.equal(await l('.rail-btn.rail-brand + :is(.rail-room, .rail-server)').count(), 1)
    assert.equal(await l('.rail-server + .rail-starter').count(), 1)
    assert.equal(await l('.rail-starter + .add').count(), 1)
    await page.setViewportSize({ width: 390, height: 528 })
    await button('Open navigation').click()
    await l('.rail-server[title="Guild"]').click()
    await l('.drawer-open').waitFor({ state: 'detached' })
    await l('.rail-server.selected[title="Guild"]').waitFor({ state: 'attached' })
    await page.setViewportSize({ width: 1366, height: 800 })
  })
  await test('Connected devices and account password management across two browsers', async () => {
    const owner = await openPage(),
      phone = await openPage()
    const signIn = async (p, action, password) => {
      const signup = action === 'register'
      await go('/' + action, '.auth', p)
      await p.locator('.auth input[autocomplete=username]').fill('devices_check')
      await p.locator('.auth input[type=password]').fill(password)
      await button(signup ? 'Create account' : 'Sign in', p).click()
      await p.locator('.live-page').waitFor()
    }
    try {
      const old = 'first-password-test',
        next = 'next-password-test'
      await signIn(owner, 'register', old)
      await signIn(phone, 'login', old)
      await go('/settings', '.settings', owner)
      await button('Connected devices', owner).click()
      await owner.locator('.device-row').nth(1).waitFor()
      await owner.setViewportSize({ width: 375, height: 690 })
      await button('Sign out', owner).click()
      await button('Confirm sign out', owner).click()
      await phone.locator('.auth').waitFor()
      await owner.locator('.device-row').nth(1).waitFor({ state: 'detached' })
      await signIn(phone, 'login', old)
      await button('My account', owner).click()
      await button('Change password', owner).click()
      await owner.getByLabel('Current password', { exact: true }).fill(old)
      await owner.getByLabel('New password', { exact: true }).fill(next)
      await owner.getByLabel('Confirm new password').fill('wrong-confirmation')
      await button('Update password', owner).click()
      await owner.locator('.password-form [role=alert]').waitFor()
      await owner.getByLabel('Confirm new password').fill(next)
      await button('Update password', owner).click()
      await phone.locator('.auth').waitFor()
      await button('Change password', owner).waitFor()
      await signIn(phone, 'login', next)
      await button('Connected devices', owner).click()
      await owner.locator('.device-row').nth(1).waitFor()
      assert.ok(await owner.locator('.settings-body').evaluate((el) => el.scrollWidth <= el.clientWidth))
    } finally {
      await owner.close()
      await phone.close()
    }
  })
} finally {
  await browser.close()
  await server.close()
}
console.log({ failed, errors: [...new Set(errors)] })
if (failed || errors.length) process.exitCode = 1
