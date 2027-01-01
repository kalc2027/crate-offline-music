const PALETTES: Array<[string, string, string]> = [
  ['#141615', '#00ff66', '#f2efe6'],
  ['#191713', '#ff6138', '#f2efe6'],
  ['#11161a', '#8fceee', '#f4b970'],
  ['#1b1218', '#f8a5d2', '#00ff66'],
  ['#171713', '#f4b970', '#ff6138'],
  ['#101814', '#00ff66', '#8fceee'],
]

function hashStr(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return Math.abs(h)
}

function svgUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

export function makeCoverDataUri(title: string, artist = '', accentHex?: string): string {
  const seed = hashStr(`${title}|${artist}`)
  const [bg, defaultA, fg] = PALETTES[seed % PALETTES.length]
  const a = accentHex ?? defaultA
  const variant = seed % 6
  let art = ''
  if (variant === 0) {
    art = `<circle cx="300" cy="300" r="210" fill="${fg}"/><circle cx="300" cy="300" r="165" fill="none" stroke="${bg}" stroke-width="3"/><circle cx="300" cy="300" r="135" fill="none" stroke="${bg}" stroke-width="2"/><circle cx="300" cy="300" r="105" fill="none" stroke="${bg}" stroke-width="2"/><circle cx="300" cy="300" r="76" fill="${a}"/><circle cx="300" cy="300" r="18" fill="${bg}"/><rect x="36" y="36" width="130" height="130" fill="${a}"/>`
  } else if (variant === 1) {
    art = `<rect x="0" y="0" width="600" height="600" fill="${a}"/><circle cx="430" cy="200" r="190" fill="${bg}"/><circle cx="430" cy="200" r="120" fill="${fg}"/><rect x="0" y="360" width="600" height="240" fill="${bg}"/>${[0, 1, 2, 3, 4, 5, 6].map(i => `<rect x="${48 + i * 76}" y="${400 - (i % 3) * 28}" width="30" height="${80 + (i % 3) * 28}" fill="${a}"/>`).join('')}`
  } else if (variant === 2) {
    art = `<rect x="60" y="60" width="480" height="480" fill="none" stroke="${fg}" stroke-width="4"/><path d="M60 540 A240 240 0 0 1 540 300 L540 540 Z" fill="${a}"/><circle cx="200" cy="190" r="76" fill="${fg}"/><rect x="300" y="90" width="24" height="180" fill="${a}"/>`
  } else if (variant === 3) {
    art = `<circle cx="300" cy="290" r="200" fill="${a}"/><rect x="0" y="290" width="600" height="310" fill="${bg}"/>${[0, 1, 2, 3, 4, 5].map(i => `<rect x="0" y="${312 + i * 40}" width="600" height="14" fill="${fg}" opacity="${0.9 - i * 0.12}"/>`).join('')}<circle cx="130" cy="120" r="24" fill="${fg}"/>`
  } else if (variant === 4) {
    let checks = ''
    for (let r = 0; r < 6; r++) for (let c = 0; c < 6; c++) if ((r + c) % 2 === 0) checks += `<rect x="${c * 100}" y="${r * 100}" width="100" height="100" fill="${bg}" opacity="0.16"/>`
    art = `${checks}<circle cx="300" cy="300" r="185" fill="${bg}"/><circle cx="300" cy="300" r="145" fill="none" stroke="${fg}" stroke-width="2"/><circle cx="300" cy="300" r="64" fill="${fg}"/><circle cx="300" cy="300" r="14" fill="${bg}"/>`
  } else {
    art = `<rect x="40" y="40" width="520" height="520" rx="260" fill="${a}"/><path d="M80 320 L200 160 L300 440 L400 160 L520 320" fill="none" stroke="${bg}" stroke-width="34" stroke-linecap="square"/><circle cx="300" cy="300" r="26" fill="${fg}"/>`
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600"><rect width="600" height="600" fill="${bg}"/>${art}</svg>`
  return svgUri(svg)
}

export function starterCover(kind: 'neon' | 'dust' | 'current' | 'glass'): string {
  if (kind === 'neon') {
    return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><rect width="600" height="600" fill="#141615"/><circle cx="300" cy="270" r="170" fill="#ff6138"/><rect x="0" y="270" width="600" height="330" fill="#141615"/>${[0, 1, 2, 3, 4, 5, 6].map(i => `<rect x="0" y="${290 + i * 32}" width="600" height="10" fill="#00ff66"/>`).join('')}<path d="M0 330 L150 260 L260 320 L410 230 L600 330" fill="none" stroke="#8fceee" stroke-width="8"/></svg>`)
  }
  if (kind === 'dust') {
    return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><rect width="600" height="600" fill="#f4b970"/><rect x="70" y="110" width="460" height="380" rx="18" fill="#141615"/><circle cx="215" cy="290" r="98" fill="#2b2b26" stroke="#f4b970" stroke-width="8"/><circle cx="385" cy="290" r="98" fill="#2b2b26" stroke="#f4b970" stroke-width="8"/><circle cx="215" cy="290" r="22" fill="#f4b970"/><circle cx="385" cy="290" r="22" fill="#f4b970"/><rect x="180" y="282" width="240" height="16" fill="#f4b970"/></svg>`)
  }
  if (kind === 'current') {
    return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><rect width="600" height="600" fill="#8fceee"/><circle cx="300" cy="300" r="230" fill="none" stroke="#141615" stroke-width="26"/><circle cx="300" cy="300" r="155" fill="none" stroke="#141615" stroke-width="26"/><circle cx="300" cy="300" r="80" fill="#ff6138"/><circle cx="300" cy="300" r="20" fill="#141615"/></svg>`)
  }
  return svgUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><rect width="600" height="600" fill="#141615"/><polygon points="300,80 500,460 100,460" fill="none" stroke="#f8a5d2" stroke-width="14"/><polygon points="300,170 440,440 160,440" fill="none" stroke="#8fceee" stroke-width="10"/><polygon points="300,250 380,420 220,420" fill="#00ff66"/></svg>`)
}
