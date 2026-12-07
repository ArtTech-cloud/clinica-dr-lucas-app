import type { PhotoKind } from './types';

const PALETTES: [string, string][] = [
  ['#f1e9dc', '#dcc6a6'],
  ['#f2e4dc', '#dcbba8'],
  ['#ecebe3', '#cdc7b2'],
  ['#f3e6d4', '#e0c29e'],
];

/** Imagens ilustrativas para os dados de demonstração. Nunca são fotos de pacientes. */
export function placeholder(kind: PhotoKind, seed = 0): string {
  const panel = (id: number, x: number, y: number, w: number, h: number, caption: string, alpha: number) => {
    const [from, to] = PALETTES[id % PALETTES.length];
    const base = Math.min(w, h);
    return (
      `<defs><linearGradient id="g${id}" x1="0" y1="0" x2="1" y2="1">` +
      `<stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs>` +
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="url(#g${id})"/>` +
      `<ellipse cx="${x + w / 2}" cy="${y + h * 0.46}" rx="${base * 0.27}" ry="${base * 0.34}" fill="#ffffff" opacity="${alpha}" stroke="#7d5f3c" stroke-opacity=".38" stroke-width="5"/>` +
      `<text x="${x + w / 2}" y="${y + h - 36}" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-style="italic" font-size="40" fill="#7d5f3c" opacity=".85">${caption}</text>`
    );
  };

  let body: string;
  if (kind === 'montage') {
    // Montagens de antes e depois: em duas colunas ou em duas linhas.
    body =
      seed % 2 === 0
        ? panel(seed, 0, 0, 1200, 600, 'Antes', 0.42) + panel(seed + 1, 0, 600, 1200, 600, 'Depois', 0.6) +
          '<rect x="0" y="598" width="1200" height="4" fill="#ffffff"/>'
        : panel(seed, 0, 0, 600, 1200, 'Antes', 0.42) + panel(seed + 1, 600, 0, 600, 1200, 'Depois', 0.6) +
          '<rect x="598" y="0" width="4" height="1200" fill="#ffffff"/>';
  } else {
    body = panel(seed, 0, 0, 1200, 1200, kind === 'before' ? 'Antes' : 'Depois', kind === 'before' ? 0.42 : 0.6);
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="1200" viewBox="0 0 1200 1200">${body}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
