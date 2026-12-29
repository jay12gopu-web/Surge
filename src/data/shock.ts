export type Cycle = 'monthly'
export type Membership = {
  cycle: Cycle
  started: number
  periodEnd: number
  renewal: boolean
  preview?: boolean
  nextCycle?: Cycle
}
export type Perks = {
  boosts: string[]
  nicknames: Record<string, string>
  banner?: string
  ring: boolean
  styledName: boolean
  background: string
  quality: '720p' | '1080p' | '4K'
}
export const defaultPerks: Perks = {
  boosts: [],
  nicknames: {},
  ring: true,
  styledName: true,
  background: '',
  quality: '1080p',
}
export const standardThemes = ['Midnight', 'Carbon', 'Deep violet']
export const premiumThemes = ['Aurora', 'Eclipse', 'Dusk']
const monthlyRupees = 299
const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})
export const price: Record<Cycle, string> = {
  monthly: inr.format(monthlyRupees),
}
export const planDate = (n: number) =>
  new Date(n).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
export function limits(active: boolean, boosted = false) {
  return {
    characters: active ? 4000 : 2000,
    group: active ? 25 : 10,
    lounges: active ? 200 : 100,
    fileMB: active || boosted ? 50 : 10,
  }
}
