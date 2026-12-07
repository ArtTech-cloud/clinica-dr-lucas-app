import { useRef, type MouseEvent } from 'react';
import type { ApplicationPoint } from '../lib/types';
import { uid } from '../lib/procedures';

const WIDTH = 200;
const HEIGHT = 297;

/**
 * Mapa de aplicação: ilustração anatômica dos músculos da face (vista frontal) sobre a qual
 * os pontos de aplicação são marcados. Sem "onChange", apenas exibe os pontos já registrados.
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
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="Mapa de aplicação no rosto"
      onClick={handleTap}
    >
      <image href="anatomy/face-muscles.jpg" x="0" y="0" width={WIDTH} height={HEIGHT} preserveAspectRatio="xMidYMid slice" />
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
