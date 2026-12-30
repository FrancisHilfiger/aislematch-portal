import { h, clear, sheet } from './lib.js'
import { CANVAS_SIZES, SWATCHES, SHAPES, SIZES, FEATURE_TYPES, PRESETS, CHAIR, nodeDims, chairPoints, snap, parseLayout, uid, nextTableLabel, capacity } from './floor.js'

const NS = 'http://www.w3.org/2000/svg'
export function s(tag, attrs, ...kids) {
  const e = document.createElementNS(NS, tag)
  for (const k in attrs || {}) if (attrs[k] != null) e.setAttribute(k, attrs[k])
  kids.flat().forEach(c => c && e.appendChild(typeof c === 'string' ? document.createTextNode(c) : c))
  return e
}

export function drawTable(t, sel) {
  const d = nodeDims(t.shape, t.scale)
  const g = s('g', { transform: 'translate(' + t.x + ',' + t.y + ')', 'data-id': t.id, 'data-kind': 'table', style: 'cursor:' + (t.locked ? 'default' : 'grab') })
  const inner = s('g', { transform: 'rotate(' + (t.rot || 0) + ' ' + d.w / 2 + ' ' + d.h / 2 + ')' })
  chairPoints(t.shape, t.scale, t.seats).forEach((p, i) => {
    const st = t.off && t.off[String(i)]
    if (st === 'removed') return
    inner.appendChild(s('circle', { cx: p.x, cy: p.y, r: CHAIR / 2, fill: st === 'disabled' ? '#e6dfd6' : '#fff', stroke: '#36241C', 'stroke-opacity': st ? '.25' : '.55', 'stroke-width': 1 }))
  })
  const bx = (d.w - d.bw) / 2, by = (d.h - d.bh) / 2
  if (t.shape === 'round') inner.appendChild(s('circle', { cx: d.w / 2, cy: d.h / 2, r: d.bw / 2, fill: t.color, 'fill-opacity': '.92' }))
  else if (t.shape === 'oval') inner.appendChild(s('ellipse', { cx: d.w / 2, cy: d.h / 2, rx: d.bw / 2, ry: d.bh / 2, fill: t.color, 'fill-opacity': '.92' }))
  else inner.appendChild(s('rect', { x: bx, y: by, width: d.bw, height: d.bh, rx: t.shape === 'rect' ? 8 : 10, fill: t.color, 'fill-opacity': '.92' }))
  g.appendChild(inner)
  g.appendChild(s('text', { x: d.w / 2, y: d.h / 2 - 2, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 600, fill: '#fff', 'pointer-events': 'none', style: 'font-family:Montserrat,sans-serif' }, t.label))
  g.appendChild(s('text', { x: d.w / 2, y: d.h / 2 + 12, 'text-anchor': 'middle', 'font-size': 10.5, fill: '#fff', 'fill-opacity': '.85', 'pointer-events': 'none', style: 'font-family:Montserrat,sans-serif' }, capacity(t) + ' seats'))
  if (sel) g.appendChild(s('rect', { x: -2, y: -2, width: d.w + 4, height: d.h + 4, rx: 10, fill: 'none', stroke: '#C3A475', 'stroke-width': 2, 'stroke-dasharray': '5 4', 'pointer-events': 'none' }))
  return g
}

export function drawFeature(f, sel) {
  const g = s('g', { transform: 'translate(' + f.x + ',' + f.y + ')', 'data-id': f.id, 'data-kind': 'feature', style: 'cursor:' + (f.locked ? 'default' : 'grab') })
  g.appendChild(s('g', { transform: 'rotate(' + (f.rot || 0) + ' ' + f.w / 2 + ' ' + f.h / 2 + ')' },
    s('rect', { width: f.w, height: f.h, rx: 8, fill: f.color, 'fill-opacity': '.82' }),
    s('text', { x: f.w / 2, y: f.h / 2 + 4, 'text-anchor': 'middle', 'font-size': 12, 'font-weight': 600, fill: '#fff', 'pointer-events': 'none', style: 'font-family:Montserrat,sans-serif' }, f.label)))
  if (sel) g.appendChild(s('rect', { x: -2, y: -2, width: f.w + 4, height: f.h + 4, rx: 10, fill: 'none', stroke: '#C3A475', 'stroke-width': 2, 'stroke-dasharray': '5 4', 'pointer-events': 'none' }))
  return g
}

export function floorSvg(canvas, tables, features, selected, extra) {
  const svg = s('svg', { viewBox: '0 0 ' + canvas.w + ' ' + canvas.h, class: 'fp-svg', preserveAspectRatio: 'xMidYMid meet' })
  svg.appendChild(s('defs', null, s('pattern', { id: 'fpg', width: 20, height: 20, patternUnits: 'userSpaceOnUse' }, s('circle', { cx: 1, cy: 1, r: 1, fill: '#36241C', 'fill-opacity': '.14' }))))
  svg.appendChild(s('rect', { width: canvas.w, height: canvas.h, fill: '#fff' }))
  svg.appendChild(s('rect', { width: canvas.w, height: canvas.h, fill: 'url(#fpg)' }))
  svg.appendChild(s('rect', { x: 1, y: 1, width: canvas.w - 2, height: canvas.h - 2, fill: 'none', stroke: '#36241C', 'stroke-opacity': '.35', 'stroke-width': 2 }))
  features.forEach(f => svg.appendChild(drawFeature(f, selected && selected.kind === 'feature' && selected.id === f.id)))
  tables.forEach(t => svg.appendChild(drawTable(t, selected && selected.kind === 'table' && selected.id === t.id)))
  if (extra) extra(svg)
  return svg
}

export async function renderFloorPlan(C, view) {
  const v = C.vendor
  let tables = [], features = [], canvas = { w: 800, h: 640 }, layoutType = 'custom'
  let selected = null, snapOn = true, dirty = false, zoom = 1
  const hist = []
  const raw = (await C.sb.from('vendor_profiles').select('venue_layout, venue_layout_type').eq('id', v.id).maybeSingle()).data
  if (raw && raw.venue_layout) { const p = parseLayout(raw.venue_layout); tables = p.tables; features = p.features; canvas = p.canvas; layoutType = raw.venue_layout_type || 'custom' }
  const snapshot = () => JSON.stringify({ tables, features, canvas })
  const push = () => { hist.push(snapshot()); if (hist.length > 40) hist.shift() }
  const undo = () => { const p = hist.pop(); if (!p) { C.toast('Nothing to undo'); return } const o = JSON.parse(p); tables = o.tables; features = o.features; canvas = o.canvas; selected = null; dirty = true; draw() }

  const head = h('div', { class: 'pagehead' }, h('h1', { class: 'h1' }, 'Floor plan'), h('p', null, 'Build your room once. Couples who book you get this layout for their seating plan.'))
  const bar = h('div', { class: 'fp-bar' }), stage = h('div', { class: 'fp-stage' }), insp = h('div', { class: 'fp-insp' })
  view.append(head, bar, stage, insp)

  const find = () => selected && (selected.kind === 'table' ? tables : features).find(x => x.id === selected.id)
  const seats = () => tables.reduce((a, t) => a + capacity(t), 0)

  const mkBtn = (label, fn, cls) => h('button', { class: 'btn sm ' + (cls || 'ghost'), onclick: fn }, label)
  const addTable = () => {
    push(); const last = tables[tables.length - 1]
    const d = nodeDims(last ? last.shape : 'round', last ? last.scale : 1)
    const t = { id: uid(), label: nextTableLabel(tables), shape: last ? last.shape : 'round', seats: last ? last.seats : 8, x: snap(canvas.w / 2 - d.w / 2 + (tables.length % 4) * 24, true), y: snap(canvas.h / 2 - d.h / 2 + (tables.length % 4) * 24, true), rot: 0, scale: last ? last.scale : 1, color: SWATCHES[(tables.length * 5) % SWATCHES.length] }
    tables.push(t); selected = { kind: 'table', id: t.id }; dirty = true; draw()
  }
  const addFeature = (type) => {
    push(); const ft = FEATURE_TYPES.find(f => f.type === type)
    const f = { id: uid(), type, label: ft.label, w: ft.w, h: ft.h, color: ft.color, rot: 0, x: snap(canvas.w / 2 - ft.w / 2, true), y: snap(canvas.h / 2 - ft.h / 2, true) }
    features.push(f); selected = { kind: 'feature', id: f.id }; dirty = true; draw()
  }
  const featureSheet = () => { const sh = sheet(C.root, { title: 'Add a feature', body: h('div', { class: 'chips' }, FEATURE_TYPES.map(f => h('button', { class: 'chip', onclick: () => { sh.close(); addFeature(f.type) } }, f.label))) }) }
  const presetSheet = () => {
    const sh = sheet(C.root, { title: 'Start from a layout', body: h('div', { class: 'list', style: { borderTop: '0' } }, PRESETS.map(p => h('button', { class: 'item', onclick: () => {
      if (tables.length + features.length && !confirm('Replace your current layout?')) return
      push(); const b = p.build(); tables = b.tables; features = b.features; canvas = b.canvas; layoutType = p.key; selected = null; dirty = true; sh.close(); draw()
    } }, h('div', { class: 'body' }, h('div', { class: 't' }, p.label), h('div', { class: 's', style: { whiteSpace: 'normal' } }, p.desc))))) })
  }
  const roomSheet = () => { const sh = sheet(C.root, { title: 'Room size', body: h('div', { class: 'chips' }, CANVAS_SIZES.map(c => h('button', { class: 'chip' + (c.w === canvas.w ? ' on' : ''), onclick: () => { push(); canvas = { w: c.w, h: c.h }; dirty = true; sh.close(); draw() } }, c.label + ', ' + c.w + ' x ' + c.h)))}) }
  const save = async (btn) => {
    btn.disabled = true; btn.textContent = 'Saving...'
    const { error } = await C.sb.from('vendor_profiles').update({ venue_layout: { v: 2, canvas, tables, features, updatedAt: new Date().toISOString() }, venue_layout_type: layoutType }).eq('id', v.id)
    if (error) { C.toast(C.err(error), true); btn.disabled = false; btn.textContent = 'Save'; return }
    dirty = false; C.toast('Saved. Couples who book you get this layout automatically.'); draw()
  }

  const num = (label, val, set, min, max, step) => h('div', { class: 'fp-num' }, h('span', null, label), h('button', { class: 'iconbtn', onclick: () => set(Math.max(min, val - step)) }, '-'), h('b', null, String(Math.round(val))), h('button', { class: 'iconbtn', onclick: () => set(Math.min(max, val + step)) }, '+'))
  const patch = (p) => { push(); Object.assign(find(), p); dirty = true; draw() }
  const drawInsp = () => {
    clear(insp)
    const o = find(); if (!o) { insp.appendChild(h('p', { class: 'tiny' }, tables.length + features.length ? 'Tap a table or feature to edit it. Drag to move.' : 'Pick a layout or add a table to start.')); return }
    const label = h('input', { class: 'input', value: o.label }); label.addEventListener('change', () => patch({ label: label.value.trim() || o.label }))
    const row = (...k) => h('div', { class: 'fp-row' }, k)
    insp.appendChild(h('div', { class: 'h3' }, selected.kind === 'table' ? 'Table' : 'Feature'))
    insp.appendChild(row(h('label', { class: 'field', style: { flex: '1' } }, h('span', { class: 'lbl' }, 'Label'), label)))
    if (selected.kind === 'table') {
      insp.appendChild(row(h('div', { class: 'chips' }, SHAPES.map(sh => h('button', { class: 'chip' + (o.shape === sh.key ? ' on' : ''), onclick: () => patch({ shape: sh.key }) }, sh.label)))))
      insp.appendChild(row(num('Seats', o.seats, (n) => patch({ seats: n }), 1, 40, 1), h('div', { class: 'chips' }, SIZES.map(z => h('button', { class: 'chip' + (Math.abs(o.scale - z.scale) < .01 ? ' on' : ''), onclick: () => patch({ scale: z.scale }) }, z.label)))))
    } else {
      insp.appendChild(row(num('Width', o.w, (n) => patch({ w: n }), 30, 600, 10), num('Height', o.h, (n) => patch({ h: n }), 30, 600, 10)))
    }
    insp.appendChild(row(h('div', { class: 'sw' }, SWATCHES.map(c => h('button', { class: 'swatch' + (o.color === c ? ' on' : ''), style: { background: c }, 'aria-label': 'Colour ' + c, onclick: () => patch({ color: c }) })))))
    insp.appendChild(row(mkBtn('Rotate left', () => patch({ rot: ((o.rot || 0) - 15 + 360) % 360 })), mkBtn('Rotate right', () => patch({ rot: ((o.rot || 0) + 15) % 360 })), mkBtn(o.locked ? 'Unlock' : 'Lock', () => patch({ locked: !o.locked })),
      mkBtn('Duplicate', () => { push(); const c = { ...o, id: uid(), x: o.x + 30, y: o.y + 30, locked: false }; if (selected.kind === 'table') { c.label = nextTableLabel(tables); tables.push(c) } else features.push(c); selected = { kind: selected.kind, id: c.id }; dirty = true; draw() }),
      mkBtn('Remove', () => { push(); if (selected.kind === 'table') tables = tables.filter(x => x.id !== o.id); else features = features.filter(x => x.id !== o.id); selected = null; dirty = true; draw() }, 'danger')))
  }

  const drawBar = () => {
    clear(bar)
    const sv = h('button', { class: 'btn sm', disabled: !dirty }, dirty ? 'Save' : 'Saved'); sv.addEventListener('click', () => save(sv))
    bar.append(h('div', { class: 'fp-sum' }, tables.length + ' tables, ' + seats() + ' seats' + (features.length ? ', ' + features.length + ' features' : '')),
      h('div', { class: 'fp-tools' }, mkBtn('+ Table', addTable, ''), mkBtn('+ Feature', featureSheet), mkBtn('Layouts', presetSheet), mkBtn('Room size', roomSheet),
        mkBtn(snapOn ? 'Snap: on' : 'Snap: off', () => { snapOn = !snapOn; drawBar() }), mkBtn('Undo', undo), mkBtn('-', () => { zoom = Math.max(.5, zoom - .15); applyZoom() }), mkBtn('+', () => { zoom = Math.min(2.2, zoom + .15); applyZoom() }), sv))
  }
  const applyZoom = () => { const sv = stage.querySelector('svg'); if (sv) sv.style.width = (zoom * 100) + '%' }
  const drawStage = () => {
    clear(stage)
    const svg = floorSvg(canvas, tables, features, selected)
    stage.appendChild(svg); applyZoom()
    if (!tables.length && !features.length) stage.appendChild(h('div', { class: 'fp-empty' }, h('div', { class: 'h3' }, 'Build your room'), h('p', null, 'Tap + Table, pick a layout, or add a stage and dance floor.')))
    let drag = null
    const pt = (e) => { const m = svg.getScreenCTM().inverse(); const p = svg.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; return p.matrixTransform(m) }
    svg.addEventListener('pointerdown', (e) => {
      const g = e.target.closest('g[data-id]')
      if (!g) { if (selected) { selected = null; drawStage(); drawInsp() } return }
      const kind = g.getAttribute('data-kind'), id = g.getAttribute('data-id')
      const o = (kind === 'table' ? tables : features).find(x => x.id === id)
      selected = { kind, id }; drawInsp()
      svg.querySelectorAll('rect[stroke-dasharray]').forEach(r => r.remove())
      if (o.locked) { drawStage(); return }
      const p = pt(e); drag = { o, dx: p.x - o.x, dy: p.y - o.y, moved: false }
      svg.setPointerCapture(e.pointerId)
    })
    svg.addEventListener('pointermove', (e) => {
      if (!drag) return
      if (!drag.moved) { push(); drag.moved = true }
      const p = pt(e); drag.o.x = snap(Math.max(0, Math.min(canvas.w - 20, p.x - drag.dx)), snapOn); drag.o.y = snap(Math.max(0, Math.min(canvas.h - 20, p.y - drag.dy)), snapOn)
      const g = svg.querySelector('g[data-id="' + drag.o.id + '"]'); if (g) g.setAttribute('transform', 'translate(' + drag.o.x + ',' + drag.o.y + ')')
    })
    const end = () => { if (!drag) return; const m = drag.moved; drag = null; if (m) { dirty = true; drawBar() } drawStage() }
    svg.addEventListener('pointerup', end); svg.addEventListener('pointercancel', end)
  }
  const draw = () => { drawBar(); drawStage(); drawInsp() }
  draw()
  const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = '' } }
  window.addEventListener('beforeunload', warn)
  return () => window.removeEventListener('beforeunload', warn)
}
