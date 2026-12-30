




export const CANVAS_SIZES = [
  { key: 'compact',  label: 'Compact',  w: 640,  h: 520 },
  { key: 'standard', label: 'Standard', w: 800,  h: 640 },
  { key: 'large',    label: 'Large',    w: 1040, h: 820 },
  { key: 'grand',    label: 'Grand',    w: 1360, h: 1040 },
]

export const SWATCHES = [
  '#352219', '#7a5040', '#b05a7a', '#c97b63', '#d9a441', '#8aa17a',
  '#4f7c6b', '#5b8fa8', '#8fa0a8', '#b7c2c8', '#6c6fb5', '#9a7bb0',
]

export const SHAPES = [
  { key: 'round', label: 'Round' },
  { key: 'oval', label: 'Oval' },
  { key: 'rect', label: 'Square' },
  { key: 'rectangle', label: 'Rectangle' },
  { key: 'long', label: 'Banquet' },
]

export const SIZES = [
  { key: 's', label: 'S', scale: 0.8 },
  { key: 'm', label: 'M', scale: 1 },
  { key: 'l', label: 'L', scale: 1.25 },
  { key: 'xl', label: 'XL', scale: 1.5 },
]

export const FEATURE_TYPES = [
  { type: 'dance',    label: 'Dance floor',   w: 170, h: 170, color: '#b7c2c8' },
  { type: 'stage',    label: 'Stage',         w: 210, h: 80,  color: '#352219' },
  { type: 'ceremony', label: 'Ceremony',      w: 240, h: 150, color: '#c97b63' },
  { type: 'bar',      label: 'Bar',           w: 170, h: 52,  color: '#7a5040' },
  { type: 'buffet',   label: 'Buffet',        w: 210, h: 52,  color: '#d9a441' },
  { type: 'dj',       label: 'DJ / band',     w: 100, h: 64,  color: '#6c6fb5' },
  { type: 'cake',     label: 'Cake table',    w: 64,  h: 64,  color: '#b05a7a' },
  { type: 'gifts',    label: 'Gifts & cards', w: 90,  h: 54,  color: '#8aa17a' },
  { type: 'booth',    label: 'Photo booth',   w: 76,  h: 76,  color: '#9a7bb0' },
  { type: 'entry',    label: 'Entrance',      w: 90,  h: 34,  color: '#4f7c6b' },
  { type: 'toilets',  label: 'Toilets',       w: 84,  h: 62,  color: '#8fa0a8' },
  { type: 'custom',   label: 'Custom label',  w: 110, h: 60,  color: '#8fa0a8' },
]

export function capacity(t) {
  const off = t.off ?? {}
  let n = 0
  for (let i = 0; i < t.seats; i++) if (off[String(i)]) n++
  return Math.max(0, t.seats - n)
}

export const CHAIR = 13
export const PAD = 18

export function bodyDims(shape, scale) {
  const s = scale || 1
  switch (shape) {
    case 'round':     return { w: 76 * s,  h: 76 * s }
    case 'oval':      return { w: 124 * s, h: 78 * s }
    case 'rectangle': return { w: 124 * s, h: 74 * s }
    case 'long':      return { w: 170 * s, h: 50 * s }
    default:          return { w: 76 * s,  h: 76 * s }
  }
}

export function nodeDims(shape, scale) {
  const b = bodyDims(shape, scale)
  return { w: b.w + PAD * 2, h: b.h + PAD * 2, bw: b.w, bh: b.h }
}

export function chairPoints(shape, scale, seats) {
  const { w, h, bw, bh } = nodeDims(shape, scale)
  const cx = w / 2, cy = h / 2
  const n = Math.max(0, Math.min(Math.round(seats), 40))
  const out = []
  if (!n) return out
  const off = CHAIR / 2 + 3
  if (shape === 'round' || shape === 'oval') {
    const rx = bw / 2 + off, ry = bh / 2 + off
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 - Math.PI / 2
      out.push({ x: cx + rx * Math.cos(a), y: cy + ry * Math.sin(a) })
    }
    return out
  }
  if (shape === 'rectangle' || shape === 'long') {
    const top = Math.ceil(n / 2), bot = n - top
    for (let i = 0; i < top; i++) out.push({ x: cx - bw / 2 + ((i + 0.5) / top) * bw, y: cy - bh / 2 - off })
    for (let i = 0; i < bot; i++) out.push({ x: cx - bw / 2 + ((i + 0.5) / bot) * bw, y: cy + bh / 2 + off })
    return out
  }
  const per = 2 * (bw + bh)
  for (let i = 0; i < n; i++) {
    let d = ((i + 0.5) / n) * per
    if (d < bw) out.push({ x: cx - bw / 2 + d, y: cy - bh / 2 - off })
    else if ((d -= bw) < bh) out.push({ x: cx + bw / 2 + off, y: cy - bh / 2 + d })
    else if ((d -= bh) < bw) out.push({ x: cx + bw / 2 - d, y: cy + bh / 2 + off })
    else { d -= bw; out.push({ x: cx - bw / 2 - off, y: cy + bh / 2 - d }) }
  }
  return out
}

export const snap = (v, on, g = 10) => (on ? Math.round(v / g) * g : Math.round(v))

export function normShape(s) {
  return ['round', 'oval', 'rect', 'rectangle', 'long'].includes(s) ? s : 'round'
}

export function normTable(t, i) {
  return {
    id: String(t.id ?? `t${i}`),
    label: t.label ?? t.name ?? `Table ${i + 1}`,
    shape: normShape(t.shape),
    seats: Number(t.seats) >= 0 ? Number(t.seats) : 8,
    x: Number.isFinite(Number(t.x)) ? Number(t.x) : 40 + (i % 5) * 150,
    y: Number.isFinite(Number(t.y)) ? Number(t.y) : 40 + Math.floor(i / 5) * 150,
    rot: Number(t.rot) || 0,
    scale: Number(t.scale) || 1,
    color: t.color || SWATCHES[(i * 5) % SWATCHES.length],
    locked: !!t.locked,
    off: t.off && typeof t.off === 'object' ? t.off : undefined,
  }
}

export function normFeature(f, i) {
  return {
    id: String(f.id ?? `f${i}`),
    type: f.type ?? 'custom',
    label: f.label ?? 'Feature',
    x: Number(f.x) || 0, y: Number(f.y) || 0,
    w: Number(f.w) || 100, h: Number(f.h) || 60,
    rot: Number(f.rot) || 0,
    color: f.color || '#8fa0a8',
    locked: !!f.locked,
  }
}

export function parseLayout(raw) {
  const rawTables = Array.isArray(raw?.tables) ? raw.tables : []
  const features = (Array.isArray(raw?.features) ? raw.features : []).map(normFeature)
  const tables = []
  rawTables.forEach((t, i) => {
    if (Number(t.seats) === 0) {
      features.push(normFeature({ id: t.id, type: 'dance', label: t.label, x: t.x, y: t.y, w: 160, h: 160, color: '#b7c2c8' }, features.length))
    } else tables.push(normTable(t, i))
  })
  const canvas = raw?.canvas?.w && raw?.canvas?.h ? { w: Number(raw.canvas.w), h: Number(raw.canvas.h) } : { w: 800, h: 640 }
  return { tables, features, canvas }
}

export const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6)

export function nextTableLabel(tables) {
  let n = tables.length + 1
  const have = new Set(tables.map(t => t.label.trim().toLowerCase()))
  while (have.has(`table ${n}`)) n++
  return `Table ${n}`
}

export const PRESETS = [
  {
    key: 'ballroom', label: 'Ballroom', desc: 'Round tables in even rows around a central dance floor.',
    build: () => {
      const tables = []
      const pos = [[70, 60], [250, 60], [430, 60], [610, 60], [70, 440], [250, 440], [430, 440], [610, 440]]
      pos.forEach((p, i) => tables.push({ id: uid() + i, label: `Table ${i + 1}`, shape: 'round', seats: 8, x: p[0], y: p[1], rot: 0, scale: 1, color: SWATCHES[(i * 5) % SWATCHES.length] }))
      return { tables, canvas: { w: 800, h: 640 }, features: [
        { id: uid() + 'd', type: 'dance', label: 'Dance floor', x: 290, y: 230, w: 220, h: 190, rot: 0, color: '#b7c2c8' },
        { id: uid() + 's', type: 'stage', label: 'Stage', x: 290, y: 140, w: 220, h: 70, rot: 0, color: '#352219' },
      ] }
    },
  },
  {
    key: 'banquet', label: 'Banquet', desc: 'Long family-style tables with a head table across the top.',
    build: () => {
      const tables = [
        { id: uid() + 'h', label: 'Head table', shape: 'long', seats: 10, x: 230, y: 40, rot: 0, scale: 1.2, color: '#b05a7a' },
      ]
      for (let i = 0; i < 4; i++) tables.push({ id: uid() + i, label: `Table ${i + 1}`, shape: 'long', seats: 12, x: 120 + (i % 2) * 330, y: 190 + Math.floor(i / 2) * 170, rot: 0, scale: 1.2, color: SWATCHES[(i * 3) % SWATCHES.length] })
      return { tables, features: [], canvas: { w: 800, h: 640 } }
    },
  },
  {
    key: 'cabaret', label: 'Cabaret', desc: 'Rounds fanned toward a stage with the dance floor out front.',
    build: () => {
      const tables = []
      const pos = [[60, 190], [60, 350], [230, 280], [230, 440], [570, 190], [570, 350], [400, 280], [400, 440]]
      pos.forEach((p, i) => tables.push({ id: uid() + i, label: `Table ${i + 1}`, shape: 'round', seats: 6, x: p[0], y: p[1], rot: 0, scale: 1, color: SWATCHES[(i * 5) % SWATCHES.length] }))
      return { tables, canvas: { w: 800, h: 640 }, features: [
        { id: uid() + 's', type: 'stage', label: 'Stage', x: 250, y: 30, w: 300, h: 90, rot: 0, color: '#352219' },
        { id: uid() + 'd', type: 'dance', label: 'Dance floor', x: 300, y: 140, w: 200, h: 120, rot: 0, color: '#b7c2c8' },
      ] }
    },
  },
  {
    key: 'cocktail', label: 'Cocktail', desc: 'Standing bar tables scattered around a bar and lounge.',
    build: () => {
      const tables = []
      for (let i = 0; i < 9; i++) tables.push({ id: uid() + i, label: `Bar ${i + 1}`, shape: 'round', seats: 4, x: 80 + (i % 3) * 230, y: 80 + Math.floor(i / 3) * 170, rot: 0, scale: 0.8, color: SWATCHES[(i * 5) % SWATCHES.length] })
      return { tables, canvas: { w: 800, h: 640 }, features: [{ id: uid() + 'b', type: 'bar', label: 'Bar', x: 300, y: 560, w: 200, h: 52, rot: 0, color: '#7a5040' }] }
    },
  },
  { key: 'blank', label: 'Blank canvas', desc: 'Start empty and build it your way.', build: () => ({ tables: [], features: [], canvas: { w: 800, h: 640 } }) },
]
