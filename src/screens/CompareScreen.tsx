import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, IconButton } from '../components/ui';
import { PhotoImg } from '../components/PhotoSlot';
import { ApplicationMap } from '../components/ApplicationMap';
import { useStore } from '../lib/store';
import { patientById, timeline } from '../lib/selectors';
import { fmtSmart } from '../lib/dates';
import type { ApplicationPoint } from '../lib/types';

interface PickItem {
  key: string;
  date: string;
  /** Rótulo mostrado abaixo da imagem e nas opções. */
  label: string;
  src?: string;
  /** Presente quando o item é o mapa de aplicação de um atendimento. */
  points?: ApplicationPoint[];
}

/**
 * Comparação em modo de apresentação (RF03 e RF12): mostra fotos e mapas de aplicação com as
 * respectivas datas, sem dados clínicos, para ser exibida ao paciente durante o atendimento.
 */
export default function CompareScreen() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { data } = useStore();
  const patient = patientById(data, id);
  const [beforeId, setBeforeId] = useState<string | null>(null);
  const [afterId, setAfterId] = useState<string | null>(null);

  const items = useMemo<PickItem[]>(() => {
    if (!patient) return [];
    const list: PickItem[] = [];
    for (const entry of timeline(data, patient)) {
      if (entry.kind === 'photo') {
        list.push({ key: entry.photo.id, date: entry.date, label: `${fmtSmart(entry.date)} · foto`, src: entry.photo.src });
        continue;
      }
      for (const photo of entry.procedure.photos) {
        list.push({ key: photo.id, date: entry.date, label: `${fmtSmart(entry.date)} · foto`, src: photo.src });
      }
      if (entry.procedure.points.length > 0) {
        list.push({
          key: `map-${entry.procedure.id}`,
          date: entry.date,
          label: `${fmtSmart(entry.date)} · mapa de aplicação`,
          points: entry.procedure.points,
        });
      }
    }
    return list.sort((a, b) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label));
  }, [data, patient]);

  const before = items.find((item) => item.key === beforeId) ?? items[0];
  const after = items.find((item) => item.key === afterId) ?? items[items.length - 1];
  const close = () => navigate(`/pacientes/${id}`);

  return (
    <div className="compare">
      <header className="compare-bar">
        <strong className="display" style={{ fontSize: 24 }}>
          Antes e depois
        </strong>
        <IconButton label="Fechar" icon="x" onClick={close} />
      </header>

      {items.length === 0 || !before ? (
        <div className="compare-single">
          <p>Este paciente ainda não tem fotos ou mapas de aplicação registrados.</p>
          <Button variant="secondary" onClick={close}>
            Voltar ao prontuário
          </Button>
        </div>
      ) : (
        <>
          {items.length > 1 && (
            <div className="compare-pick">
              <Picker label="Antes" items={items} value={before.key} onChange={setBeforeId} />
              <Picker label="Depois" items={items} value={after?.key ?? ''} onChange={setAfterId} />
            </div>
          )}
          <div className="compare-body">
            <Panel label="Antes" item={before} />
            {after && items.length > 1 && <Panel label="Depois" item={after} />}
          </div>
        </>
      )}
    </div>
  );
}

function Picker({ label, items, value, onChange }: { label: string; items: PickItem[]; value: string; onChange: (key: string) => void }) {
  return (
    <div className="compare-group">
      <span className="compare-pick-label">{label}</span>
      <div className="chips">
        {items.map((item) => (
          <button key={item.key} type="button" className={`chip ${item.key === value ? 'active' : ''}`} onClick={() => onChange(item.key)}>
            {item.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Panel({ label, item }: { label: string; item: PickItem }) {
  return (
    <div className="compare-panel">
      <div className="compare-img">
        {item.points ? <ApplicationMap points={item.points} /> : <PhotoImg src={item.src ?? ''} alt={`${label} — ${item.label}`} />}
      </div>
      <div className="compare-label">
        <b className="display">{label}</b>
        <span>{item.label}</span>
      </div>
    </div>
  );
}
