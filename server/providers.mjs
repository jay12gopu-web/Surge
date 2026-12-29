import { get, run, need, save, token } from './db.mjs'
import { integrations } from './state.mjs'
const env = process.env
const steam = 'https://steamcommunity.com/openid/login'
const pending = new Map()
async function pay(path, body) {
  const response = await fetch('https://api.razorpay.com/v1/' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      Authorization:
        'Basic ' + Buffer.from(env.RAZORPAY_KEY_ID + ':' + env.RAZORPAY_KEY_SECRET).toString('base64'),
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10000),
  })
  need(response.ok, 'Billing provider unavailable. Please try again later.')
  return response.json()
}
const locks = new Set()
export function providers(app, auth, push) {
  app.post('/api/billing', auth, async (req, res) => {
    const a = req.user,
      action = req.body.action
    need(
      integrations.billing && !a.guest,
      'Billing requires a registered account and configured checkout.',
    )
    need(!locks.has(a.id), 'A billing request is already in progress.')
    locks.add(a.id)
    try {
      const plan = await pay('plans/' + encodeURIComponent(env.RAZORPAY_PLAN_ID))
      need(
        plan.period === 'monthly' &&
          plan.interval === 1 &&
          plan.item.currency === 'INR' &&
          plan.item.amount === 29900,
        'The provider plan does not match ₹299 per month.',
      )
      const row = get('select * from subscriptions where account=?', a.id)
      let sub,
        ending = row?.ending || 0
      if (row) sub = await pay('subscriptions/' + row.external)
      if (action === 'start' && (!sub || ['cancelled', 'completed', 'expired'].includes(sub.status))) {
        sub = await pay('subscriptions', {
          plan_id: env.RAZORPAY_PLAN_ID,
          total_count: 120,
          quantity: 1,
          customer_notify: 1,
          notes: { account: String(a.id) },
        })
        ending = 0
      }
      need(
        sub && sub.plan_id === plan.id && sub.quantity === 1 && sub.notes?.account === String(a.id),
        'Check the subscription details.',
      )
      if (action === 'cancel' && !ending) {
        const end = sub.status === 'active'
        sub = await pay('subscriptions/' + sub.id + '/cancel', { cancel_at_cycle_end: end })
        ending = end ? 1 : 0
      }
      const until =
        sub.status === 'active' || (ending && sub.status === 'cancelled')
          ? sub.current_end * 1000 || row?.until || 0
          : 0
      run(
        'INSERT OR REPLACE INTO subscriptions VALUES(?,?,?,?,?,?)',
        a.id,
        sub.id,
        sub.status,
        sub.short_url || '',
        until,
        ending,
      )
      a.started = (sub.start_at || sub.created_at) * 1000
      a.until = until
      a.preview = false
      save(a)
      push()
      res.json({
        status: sub.status,
        link:
          sub.status === 'created' && /^https:\/\/(rzp\.io|[a-z.]*razorpay\.com)\//.test(sub.short_url)
            ? sub.short_url
            : null,
      })
    } finally {
      locks.delete(a.id)
    }
  })
  app.post('/api/steam', auth, async (req, res) => {
    const a = req.user
    need(integrations.steam && !a.guest, 'Steam import is not configured for this account.')
    if (req.body.action === 'disconnect') {
      delete a.steam
      save(a)
      push()
      return res.json({})
    }
    if (!a.steam) {
      const state = token()
      pending.set(a.id, { state, expires: Date.now() + 300000 })
      const params = new URLSearchParams({
        'openid.ns': 'http://specs.openid.net/auth/2.0',
        'openid.mode': 'checkid_setup',
        'openid.realm': env.SURGE_ORIGIN + '/',
        'openid.return_to': env.SURGE_ORIGIN + '/api/steam/callback?state=' + state,
        'openid.identity': 'http://specs.openid.net/auth/2.0/identifier_select',
        'openid.claimed_id': 'http://specs.openid.net/auth/2.0/identifier_select',
      })
      return res.json({ url: steam + '?' + params })
    }
    const params = new URLSearchParams({
      key: env.STEAM_API_KEY,
      steamid: a.steam,
      include_appinfo: '1',
      include_played_free_games: '1',
    })
    const response = await fetch(
      'https://api.steampowered.com/IPlayerService/GetOwnedGames/v1/?' + params,
      { signal: AbortSignal.timeout(12000) },
    )
    need(response.ok, 'Steam did not return your library.')
    const data = await response.json()
    need(Array.isArray(data.response?.games), 'Check Steam game detail visibility or add games manually.')
    let imported = 0
    for (const g of data.response.games)
      if (
        g.name &&
        a.library.length < 500 &&
        !a.library.some((x) => x.title.toLowerCase() === g.name.toLowerCase())
      ) {
        a.library.push({
          title: g.name,
          platform: 'PC',
          played: (g.rtime_last_played || 0) * 1000,
          cross: false,
        })
        imported++
      }
    save(a)
    push()
    res.json({ imported })
  })
  app.get('/api/steam/callback', auth, async (req, res) => {
    const a = req.user,
      nonce = pending.get(a.id)
    try {
      need(integrations.steam && nonce && nonce.state === req.query.state && nonce.expires > Date.now())
      pending.delete(a.id)
      const fields = new URLSearchParams(new URL(req.originalUrl, env.SURGE_ORIGIN).search)
      fields.delete('state')
      const val = (k) => fields.get('openid.' + k)
      const id = val('claimed_id')?.match(/^https:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/)?.[1]
      need(
        id &&
          val('identity') === val('claimed_id') &&
          val('op_endpoint') === steam &&
          val('mode') === 'id_res' &&
          val('return_to') === env.SURGE_ORIGIN + '/api/steam/callback?state=' + nonce.state,
      )
      need(
        ['claimed_id', 'identity', 'return_to', 'op_endpoint', 'response_nonce'].every((k) =>
          val('signed')?.split(',').includes(k),
        ),
      )
      fields.set('openid.mode', 'check_authentication')
      const verified = await fetch(steam, {
        method: 'POST',
        body: fields,
        signal: AbortSignal.timeout(10000),
      })
      need(verified.ok && /^is_valid:true\r?$/m.test(await verified.text()))
      a.steam = id
      save(a)
      push()
      res.redirect('/#/games?steam=linked')
    } catch {
      res.redirect('/#/games?steam=failed')
    }
  })
}

export function backupRoutes(app, auth) {
  app.post('/api/backup', auth, async (req, res) => {
    const a = req.user
    need(
      integrations.cloud && !a.guest && a.until > Date.now(),
      'A saved Shock account and configured cloud storage are required.',
    )
    const url = env.SURGE_BACKUP_URL.replace(/\/$/, '') + '/account-' + a.id + '.json'
    const write = req.body.action === 'save'
    const { name, bio, status, accent, banner, interests, library, prefs, scores } = a
    const response = await fetch(url, {
      method: write ? 'PUT' : 'GET',
      headers: { Authorization: 'Bearer ' + env.SURGE_BACKUP_TOKEN, 'Content-Type': 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      body: write
        ? JSON.stringify({
            version: 1,
            time: Date.now(),
            name,
            bio,
            status,
            accent,
            banner,
            interests,
            library,
            prefs,
            scores,
          })
        : undefined,
    })
    need(response.ok, 'Backup storage unavailable or no backup found.')
    if (write) return res.json({ saved: true })
    const backup = await response.json()
    need(backup.version === 1, 'Unrecognised backup.')
    res.json({ backup })
  })
}
