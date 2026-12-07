import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button, IconButton } from '../components/ui';
import { useStore } from '../lib/store';
import { patientById, timeline } from '../lib/selectors';
import { fmtSmart } from '../lib/dates';
import type { PhotoKind } from '../lib/types';

interface PickItem {
  key: string;
  date: string;
  src: string;
  kind: PhotoKind;
}

/**
 * Comparação em modo de apresentação (RF03): mostra apenas as fotos e as datas,
 * sem dados clínicos, para ser exibida ao paciente durante o atendimento.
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
    return timeline(data, patient)
      .flatMap((entry): PickItem[] =>
        entry.kind === 'photo'
          ? [{ key: entry.photo.id, date: entry.date, src: entry.photo.src, kind: entry.photo.kind }]
          : entry.procedure.photos.map((photo) => ({ key: photo.id, date: entry.date, src: photo.src, kind: photo.kind })),
      )
      .sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key));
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
          <p>Este paciente ainda não tem fotos registradas.</p>
          <Button variant="secondary" onClick={close}>
            Voltar ao prontuário
          </Button>
        </div>
      ) : (
        <>
          {items.length > 1 && (
            <div className="compare-pick">
              <Picker label="Foto de antes" items={items} value={before.key} onChange={setBeforeId} />
              <Picker label="Foto de depois" items={items} value={after?.key ?? ''} onChange={setAfterId} />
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
            {fmtSmart(item.date)}
            {item.kind !== 'montage' && ` · ${item.kind === 'before' ? 'antes' : 'depois'}`}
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
        <img src={item.src} alt={`${label} — ${fmtSmart(item.date)}`} />
      </div>
      <div className="compare-label">
        <b className="display">{label}</b>
        <span>{fmtSmart(item.date)}</span>
      </div>
    </div>
  );
}
