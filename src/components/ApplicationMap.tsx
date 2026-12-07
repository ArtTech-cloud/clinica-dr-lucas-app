import { useRef, type MouseEvent } from 'react';
import type { ApplicationPoint } from '../lib/types';
import { uid } from '../lib/procedures';

const WIDTH = 200;
const HEIGHT = 260;

/**
 * Mapa de aplicação: rosto em vista frontal sobre o qual os pontos de aplicação são marcados.
 * Sem "onChange", apenas exibe os pontos já registrados.
 */
export function ApplicationMap({
  points,
  onChange,
}: {
  points: ApplicationPoint[];
  /** Recebe uma atualização baseada na lista atual, para não perder toques rápidos em sequência. */
  onChange?: (update: (current: ApplicationPoint[]) => ApplicationPoint[]) => void;
}) {
  const ref = useRef<SVGSVGElement>(null);

  function handleTap(event: MouseEvent<SVGSVGElement>) {
    const svg = ref.current;
    if (!svg || !onChange) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const x = Math.round(((event.clientX - rect.left) / rect.width) * WIDTH);
    const y = Math.round(((event.clientY - rect.top) / rect.height) * HEIGHT);
    onChange((current) => [...current, { id: uid(), x, y, units: 0 }]);
  }

  return (
    <svg
      ref={ref}
      className={`app-map ${onChange ? 'editable' : ''}`}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      role="img"
      aria-label="Mapa de aplicação no rosto"
      onClick={handleTap}
    >
      <g className="map-face">
        {/* Pescoço */}
        <path d="M80 212 C 82 228, 80 242, 72 254" />
        <path d="M120 212 C 118 228, 120 242, 128 254" />
        {/* Orelhas */}
        <path d="M33 98 C 23 94, 19 108, 25 122 C 28 129, 31 132, 35 131" />
        <path d="M167 98 C 177 94, 181 108, 175 122 C 172 129, 169 132, 165 131" />
        {/* Contorno do rosto */}
        <path d="M100 14 C 140 14, 168 44, 168 90 C 168 122, 161 154, 147 180 C 136 201, 120 218, 100 218 C 80 218, 64 201, 53 180 C 39 154, 32 122, 32 90 C 32 44, 60 14, 100 14 Z" />
        {/* Cabelo */}
        <path
          className="fill-hair"
          d="M100 14 C 60 14, 32 44, 32 90 C 32 96, 32.5 102, 33.5 108 C 36 86, 46 70, 62 62 C 76 55, 88 52, 100 52 C 112 52, 124 55, 138 62 C 154 70, 164 86, 166.5 108 C 167.5 102, 168 96, 168 90 C 168 44, 140 14, 100 14 Z"
        />
        {/* Sobrancelhas */}
        <path d="M57 90 C 65 83, 82 81, 92 87" />
        <path d="M108 87 C 118 81, 135 83, 143 90" />
        {/* Olhos */}
        <path d="M61 104 C 69 96, 84 96, 91 104 C 84 110, 69 110, 61 104 Z" />
        <path d="M109 104 C 116 96, 131 96, 139 104 C 131 110, 116 110, 109 104 Z" />
        <circle className="iris" cx="76" cy="103" r="4" />
        <circle className="iris" cx="124" cy="103" r="4" />
        {/* Nariz */}
        <path d="M96 106 C 95 118, 93 128, 89 136" />
        <path d="M104 106 C 105 118, 107 128, 111 136" />
        <path d="M86 138 C 86 144, 92 147, 100 147 C 108 147, 114 144, 114 138" />
        <path d="M83 136 C 80 140, 83 145, 88 144" />
        <path d="M117 136 C 120 140, 117 145, 112 144" />
        {/* Vincos nasolabiais e queixo */}
        <path d="M82 148 C 78 157, 78 164, 83 171" />
        <path d="M118 148 C 122 157, 122 164, 117 171" />
        <path d="M90 196 C 96 201, 104 201, 110 196" />
        {/* Boca */}
        <path
          className="fill-lips"
          d="M74 168 C 84 161, 93 160, 100 165 C 107 160, 116 161, 126 168 C 116 181, 84 181, 74 168 Z"
        />
      </g>
      {points.map((point, index) => (
        <g key={point.id} className="map-point">
          <circle cx={point.x} cy={point.y} r="7" />
          <text x={point.x} y={point.y + 3} textAnchor="middle">
            {index + 1}
          </text>
        </g>
      ))}
    </svg>
  );
}
