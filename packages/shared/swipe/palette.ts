/** Local, deterministic palette extraction and perceptual matching. */
export const PALETTE_VERSION = 1;
export interface PaletteColor {
  hex: string;
  proportion: number;
}
type Vec = [number, number, number];
type Sample = { rgb: Vec; lab: Vec; weight: number };

function linear(v: number): number {
  v /= 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}
function lab(rgb: Vec): Vec {
  const [r, g, b] = rgb.map(linear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553*l + 0.793617785*m - 0.0040720468*s,
    1.9779984951*l - 2.428592205*m + 0.4505937099*s,
    0.0259040371*l + 0.7827717662*m - 0.808675766*s];
}
function distance(a: Vec, b: Vec): number {
  return Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);
}
function toHex(rgb: Vec): string {
  return '#' + rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('').toUpperCase();
}
function fromHex(hex: string): Vec {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error('Invalid HEX color');
  return [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)) as Vec;
}
export function colorDistance(a: string, b: string): number {
  return distance(lab(fromHex(a)), lab(fromHex(b)));
}

function nearest(point: Vec, centers: readonly Vec[]): number {
  let best = 0;
  for (let i = 1; i < centers.length; i++) {
    if (distance(point, centers[i]) < distance(point, centers[best])) best = i;
  }
  return best;
}

/** Input is downsampled, unpremultiplied sRGB RGBA. Transparent pixels have no weight. */
export function extractPalette(rgba: Uint8Array): PaletteColor[] {
  if (rgba.length % 4 !== 0 || rgba.length > 128 * 128 * 4) {
    throw new Error('Expected at most 128x128 RGBA pixels');
  }
  const bins = new Map<number, { rgb: Vec; weight: number }>();
  for (let i = 0; i < rgba.length; i += 4) {
    const [r,g,b,a] = [rgba[i],rgba[i+1],rgba[i+2],rgba[i+3]];
    if (a < 16) continue;
    const weight = a / 255;
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    const bin = bins.get(key) ?? { rgb: [0,0,0], weight: 0 };
    bin.rgb[0] += r * weight; bin.rgb[1] += g * weight; bin.rgb[2] += b * weight;
    bin.weight += weight;
    bins.set(key, bin);
  }
  const samples: Sample[] = [...bins.entries()].sort((a,b) => b[1].weight-a[1].weight || a[0]-b[0]).map(([,v]) => {
    const rgb = v.rgb.map(c => c / v.weight) as Vec;
    return { rgb, lab: lab(rgb), weight: v.weight };
  });
  if (!samples.length) return [];
  const total = samples.reduce((sum,s) => sum+s.weight,0);
  let centers = [samples[0].lab];
  // Seed by weighted perceptual separation, not random RGB values.
  while (centers.length < 5) {
    let best: Sample | undefined;
    let score = 0;
    for (const s of samples) {
      const d = distance(s.lab, centers[nearest(s.lab,centers)]);
      const candidate = d*d*s.weight;
      if (d >= 0.065 && candidate > score) { best = s; score = candidate; }
    }
    if (!best) break;
    centers.push(best.lab);
  }
  function groups() {
    const result = centers.map(() => ({rgb:[0,0,0] as Vec, lab:[0,0,0] as Vec, weight:0}));
    for (const s of samples) {
      const g = result[nearest(s.lab,centers)];
      for (let i=0; i<3; i++) { g.rgb[i]+=s.rgb[i]*s.weight; g.lab[i]+=s.lab[i]*s.weight; }
      g.weight += s.weight;
    }
    return result;
  }
  for (let iteration=0; iteration<8; iteration++) {
    centers = groups().filter(g=>g.weight>0).map(g=>g.lab.map(v=>v/g.weight) as Vec);
  }
  // Merge imperceptibly close clusters and tiny specks into their nearest neighbor.
  while (centers.length > 1) {
    const g = groups();
    let remove = g.findIndex(x=>x.weight/total < 0.02);
    if (remove < 0) {
      outer: for (let i=0;i<centers.length;i++) for (let j=i+1;j<centers.length;j++) {
        if (distance(centers[i],centers[j]) < 0.045) {
          remove = g[i].weight < g[j].weight ? i : j;
          break outer;
        }
      }
    }
    if (remove < 0) break;
    centers = centers.filter((_,i)=>i!==remove);
    centers = groups().filter(x=>x.weight>0).map(x=>x.lab.map(v=>v/x.weight) as Vec);
  }
  const combined = new Map<string, number>();
  for (const g of groups()) {
    if (!g.weight) continue;
    const hex = toHex(g.rgb.map(v=>v/g.weight) as Vec);
    combined.set(hex,(combined.get(hex)??0)+g.weight/total);
  }
  return [...combined].map(([hex,proportion])=>({hex,proportion})).sort((a,b)=>b.proportion-a.proportion || a.hex.localeCompare(b.hex));
}

/** Return null when the requested filter does not match. Lower distance is better. */
export function matchColors(palette: readonly PaletteColor[], selected: readonly string[], mode: 'any'|'all', threshold=0.12): number|null {
  if (!Number.isFinite(threshold) || threshold<0 || threshold>1 || selected.length>5) throw new Error('Invalid color filter');
  if (!selected.length) return 0;
  const colors = [...new Set(selected.map(s=>s.toUpperCase()))].map(fromHex).map(lab);
  const eligible = palette.filter(p=>p.proportion>=0.02).map(p=>({ lab:lab(fromHex(p.hex)), weight:p.proportion }));
  let best = Infinity;
  // For ALL, separate requested colors must be satisfied by separate swatches.
  function search(index:number, used:number, sum:number): void {
    if (index===colors.length) { best=Math.min(best,sum/colors.length); return; }
    for (let j=0;j<eligible.length;j++) {
      if (used&(1<<j)) continue;
      const d=distance(colors[index],eligible[j].lab);
      if (d<=threshold) search(index+1,used|(1<<j),sum+d+0.025*(1-eligible[j].weight));
    }
  }
  if (mode==='all') search(0,0,0);
  else for (const c of colors) for (const p of eligible) {
    const d=distance(c,p.lab);
    if (d<=threshold) best=Math.min(best,d+0.025*(1-p.weight));
  }
  return Number.isFinite(best)?best:null;
}

/** Greedy weighted transport approximation. Penalizes proportion differences. */
export function paletteDistance(a: readonly PaletteColor[], b: readonly PaletteColor[]): number|null {
  if (!a.length || !b.length) return null;
  const weights = (p:readonly PaletteColor[]) => {
    const total=p.reduce((s,c)=>s+c.proportion,0);
    if (!Number.isFinite(total)||total<=0||p.some(c=>!Number.isFinite(c.proportion)||c.proportion<0)) throw new Error('Invalid palette');
    return p.map(c=>c.proportion/total);
  };
  const x=weights(a),y=weights(b);
  const edges=a.flatMap((c,i)=>b.map((d,j)=>({i,j,d:colorDistance(c.hex,d.hex)})));
  edges.sort((p,q)=>p.d-q.d || p.i-q.i || p.j-q.j);
  let cost=0;
  for (const e of edges) {
    const mass=Math.min(x[e.i],y[e.j]);
    cost+=mass*e.d; x[e.i]-=mass; y[e.j]-=mass;
  }
  return cost;
}
