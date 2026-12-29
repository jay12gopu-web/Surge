// Run a disposable local copy without the normal database or any service credentials.
for (const key of Object.keys(process.env)) {
  if (/^(SURGE_|RAZORPAY_|STEAM_|STUN_|TURN_)/.test(key)) delete process.env[key]
}
process.env.NODE_ENV = 'development'
process.env.PORT = '5176'
process.argv.push('--dev', '--showcase')
console.log('Local preview only. Changes here reset when you close this server.')
await import('../index.mjs')
