import { h, clear } from './lib.js'

const tok = () => 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16) })

async function call(C, path, body) {
  const { data } = await C.sb.auth.getSession()
  const s = data && data.session
  if (!s) throw new Error('Please sign in again.')
  const res = await fetch(C.cfg.supabaseUrl + '/functions/v1/' + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + s.access_token, apikey: C.cfg.anonKey }, body: JSON.stringify(body) })
  const j = await res.json().catch(() => ({}))
  return { ok: res.ok, j }
}

function picker(C, onPick) {
  let session = tok(), timer = 0, seq = 0
  const input = h('input', { class: 'input', placeholder: 'Search suburb or city', autocomplete: 'off' })
  const list = h('div', { class: 'ac-list' })
  const msg = h('div', { class: 'tiny', style: { marginTop: '6px' } })
  const run = async (q) => {
    const id = ++seq
    if (q.trim().length < 2) { clear(list); msg.textContent = ''; return }
    try {
      const { ok, j } = await call(C, 'places-search', { action: 'autocomplete', input: q.trim(), sessionToken: session })
      if (id !== seq) return
      if (!ok) { msg.textContent = (j && j.error) || 'Location search is unavailable right now.'; return }
      const rs = j.results || []
      msg.textContent = rs.length ? '' : 'No suburbs found. Check the spelling.'
      clear(list)
      rs.forEach(r => list.appendChild(h('button', { type: 'button', class: 'ac-i', onclick: async () => {
        msg.textContent = 'Locating...'
        const d = await call(C, 'places-search', { action: 'details', placeId: r.placeId, sessionToken: session })
        if (!d.ok || typeof d.j.latitude !== 'number') { msg.textContent = 'Could not find that suburb on the map. Try another.'; return }
        session = tok(); clear(list); msg.textContent = ''
        input.value = r.suburb + (r.state ? ', ' + r.state : '')
        onPick({ city: r.suburb, state: r.state || '', lat: d.j.latitude, lng: d.j.longitude })
      } }, r.suburb + (r.state ? ', ' + r.state : ''))))
    } catch (e) { msg.textContent = e.message }
  }
  input.addEventListener('input', () => { onPick(null); clearTimeout(timer); timer = setTimeout(() => run(input.value), 300) })
  return { el: h('div', { class: 'ac' }, input, list, msg), reset: () => { input.value = ''; clear(list); msg.textContent = ''; onPick(null) } }
}

export async function areasCard(C) {
  const v = C.vendor
  const host = h('div', { class: 'card areas' })
  let rows = []
  const featured = String(v.subscription_tier || '').toLowerCase() === 'featured'
  const free = !!v.is_free_forever
  const load = async () => {
    const { data } = await C.sb.from('vendor_service_areas').select('id, label, city, state, radius_km, is_active, bundle_ref').eq('vendor_id', v.id).order('created_at', { ascending: true })
    rows = data || []
  }
  const draw = () => {
    clear(host)
    const included = free ? 99 : featured ? 2 : 0
    const paid = Math.max(0, rows.length - included)
    host.appendChild(h('div', { class: 'ar-head' }, h('div', null, h('div', { class: 'h3' }, 'Service areas'), h('div', { class: 'tiny' }, 'Your base location is always included. ' + (featured ? 'Featured includes 2 extra areas, then A$10 a month for each more.' : 'Add an area for A$10 a month, or three for A$20 a month.')))))
    if (!rows.length) host.appendChild(h('div', { class: 'tiny', style: { margin: '12px 0' } }, 'No extra service areas yet.'))
    else host.appendChild(h('div', { class: 'list', style: { borderTop: '0', margin: '12px 0' } }, rows.map((a, i) =>
      h('div', { class: 'item' }, h('div', { class: 'body' }, h('div', { class: 't' }, a.label || [a.city, a.state].filter(Boolean).join(', ')), h('div', { class: 's' }, (a.radius_km || 250) + ' km radius' + (i < included ? ', included' : ', A$10 a month'))),
        h('button', { class: 'linkbtn bad', onclick: async () => { const { error } = await C.sb.from('vendor_service_areas').delete().eq('id', a.id); if (error) { C.toast(C.err(error), true); return } rows = rows.filter(r => r.id !== a.id); draw(); C.toast('Removed') } }, 'Remove')))))
    const form = h('div', { class: 'ar-form' })
    let sel = null
    const p = picker(C, (x) => { sel = x; add.disabled = !x })
    const add = h('button', { class: 'btn sm', disabled: true }, 'Add area')
    add.addEventListener('click', async () => {
      if (!sel) return
      add.disabled = true; add.textContent = 'Adding...'
      try {
        const b = await call(C, 'add-service-area-billing', { areaType: 'single' })
        if (!b.ok) { if (b.j && b.j.redirect === 'billing') { C.toast(b.j.error || 'A subscription is required.', true); C.go('billing'); return } throw new Error((b.j && b.j.error) || 'Payment failed') }
        const label = [sel.city, sel.state].filter(Boolean).join(', ')
        const { error } = await C.sb.from('vendor_service_areas').insert({ vendor_id: v.id, label, city: sel.city || null, state: sel.state || null, latitude: sel.lat, longitude: sel.lng, radius_km: 250, is_active: true })
        if (error) throw error
        await load(); draw(); C.toast('Area added')
      } catch (e) { C.toast(e.message || 'Could not add that area', true); add.disabled = false; add.textContent = 'Add area' }
    })
    form.append(h('div', { class: 'lbl', style: { fontSize: '13px', fontWeight: '600', marginBottom: '8px' } }, 'Add a service area'), p.el, h('div', { class: 'sp8' }), add)
    host.appendChild(form)
    if (paid) host.appendChild(h('p', { class: 'tiny', style: { marginTop: '10px' } }, paid + ' paid area' + (paid === 1 ? '' : 's') + ', A$' + (paid * 10) + ' a month extra.'))
  }
  await load(); draw()
  return host
}
