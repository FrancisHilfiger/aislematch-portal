import { h, fmtMoney } from './lib.js'

const num = (x) => Number(x) || 0
const pct = (n, d) => (d > 0 ? Math.round((n / d) * 100) + '%' : '0%')
const trend = (a, b) => (b > 0 ? (a >= b ? '+' : '') + Math.round(((a - b) / b) * 100) + '% vs prior' : a > 0 ? 'New activity' : 'No change yet')

export async function analyticsSection(C) {
  const v = C.vendor
  const [st, bk] = await Promise.all([
    C.sb.rpc('vendor_analytics', { p_vendor_id: v.id }).then(r => r.data || null).catch(() => null),
    C.sb.from('bookings').select('total_amount, status, event_date, created_at').eq('vendor_id', v.id).in('status', ['confirmed', 'deposited', 'paid']).then(r => r.data || []).catch(() => [])
  ])
  const s = st || {}
  const total = bk.reduce((a, b) => a + num(b.total_amount), 0)
  const avg = bk.length ? total / bk.length : 0
  const byMonth = {}
  bk.forEach(b => { const d = b.event_date || b.created_at; if (!d) return; const k = new Date(d).toLocaleString('en-AU', { month: 'long', year: 'numeric' }); byMonth[k] = (byMonth[k] || 0) + num(b.total_amount) })
  const top = Object.entries(byMonth).sort((a, b) => b[1] - a[1])[0]
  const mins = s.avg_response_mins == null ? null : num(s.avg_response_mins)
  const resp = mins == null ? 'No replies yet' : mins < 60 ? mins + ' min' : mins < 1440 ? (mins / 60).toFixed(1) + ' hrs' : (mins / 1440).toFixed(1) + ' days'
  const topState = (s.top_states || [])[0]
  const topStyle = (s.top_styles || [])[0]
  const steps = [['Leads', num(s.active_leads)], ['Chats', num(s.chats)], ['Bookings', num(s.booked)]]
  const max = Math.max(...steps.map(x => x[1]), 1)
  const metrics = [
    ['Total matches', 'Every couple who has ever matched with you', String(num(s.total_matches))],
    ['Profile views', 'Last 30 days, ' + trend(num(s.views_30d), num(s.views_prev_30d)), String(num(s.views_30d))],
    ['Swipe-to-save rate', 'Right swipes out of all swipes on you', pct(num(s.swipes_right), num(s.swipes_total))],
    ['Monthly match trend', num(s.matches_this_month) + ' this month, ' + num(s.matches_last_month) + ' last month', trend(num(s.matches_this_month), num(s.matches_last_month)).replace(' vs prior', '')],
    ['Average response time', 'Your first reply to a new couple', resp],
    ['Enquiry rate', 'Matches that turned into a chat', pct(num(s.chats), num(s.total_matches))],
    ['Match to booking rate', 'Full funnel conversion', pct(num(s.booked), num(s.total_matches))],
    ['Review rating', num(s.review_count) + ' review' + (num(s.review_count) === 1 ? '' : 's'), s.avg_rating ? Number(s.avg_rating).toFixed(1) : '-'],
    ['Who matches with you', topStyle ? 'Top style: ' + topStyle.k : 'Top state and style of matched couples', topState ? String(topState.k) : '-'],
    ['Total revenue', 'Sum of confirmed booking values', fmtMoney(total)],
    ['Average booking value', 'Revenue per confirmed booking', fmtMoney(Math.round(avg))],
    ['Best performing month', 'Highest revenue month', top ? top[0] : '-']
  ]
  const feat = ['featured'].includes(String(v.subscription_tier || '').toLowerCase())
  return h('div', { class: 'sec an' },
    h('div', { class: 'sechead' }, h('h2', { class: 'h2' }, 'Analytics')),
    h('div', { class: 'an-strip' },
      [['Leads', num(s.active_leads), 'leads'], ['Chats', num(s.chats), 'messages'], ['Booked', num(s.booked), null], ['Matches', num(s.total_matches), null]].map(([l, n, to]) =>
        h(to ? 'button' : 'div', { class: 'an-cell', onclick: to ? () => C.go(to) : null }, h('div', { class: 'n' }, String(n)), h('div', { class: 'l' }, l)))),
    h('div', { class: 'an-fun' },
      h('div', { class: 'an-ft' }, h('b', null, 'Your funnel'), h('span', null, 'Leads, then chats, then bookings')),
      steps.map(([l, n], i) => {
        const w = Math.max((n / max) * 100, n > 0 ? 6 : 1.5)
        const prev = i ? steps[i - 1][1] : null
        return h('div', { class: 'an-fr' }, h('span', { class: 'fl' }, l), h('span', { class: 'ft' }, h('i', { style: { width: w + '%' } })), h('span', { class: 'fv' }, String(n), prev ? h('em', null, pct(n, prev)) : null))
      })),
    h('div', { class: 'an-met' }, metrics.map(([t, sub, val]) => h('div', { class: 'an-m' }, h('div', null, h('div', { class: 't' }, t), h('div', { class: 's' }, sub)), h('div', { class: 'v' }, val)))),
    feat ? null : h('p', { class: 'muted small', style: { marginTop: '10px' } }, 'These metrics are shown in full on every plan in the app too.'))
}
