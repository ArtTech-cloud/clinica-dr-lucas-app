import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Avatar, Badge, Button, EmptyState, PageHeader } from '../components/ui';
import { AuthorizationBadge, PaymentBadge } from '../components/domain';
import { Icon } from '../components/icons';
import { useStore } from '../lib/store';
import { fmtSmart } from '../lib/dates';
import { proceduresFor } from '../lib/selectors';
import type { Patient } from '../lib/types';
import { PatientSheet } from './PatientSheet';

const normalize = (value: string) =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

function PatientRow({ patient }: { patient: Patient }) {
  const { data } = useStore();
  const last = proceduresFor(data, patient.id)[0];
  const pending = proceduresFor(data, patient.id).some((p) => !p.historic && p.payment.status === 'pending');

  return (
    <Link className="row" to={`/pacientes/${patient.id}`}>
      <div className="row-lead">
        <Avatar name={patient.name} />
      </div>
      <div className="row-main">
        <div className="row-title">{patient.name}</div>
        <div className="row-sub">
          {[patient.whatsapp, last ? `${last.name} · ${fmtSmart(last.date)}` : 'Sem procedimento registrado']
            .filter(Boolean)
            .join(' · ')}
        </div>
      </div>
      <div className="row-trail">
        {patient.imageAuthorization === 'public' && <AuthorizationBadge value="public" />}
        {pending && <PaymentBadge method="pix" status="pending" />}
        {patient.status === 'inactive' && <Badge tone="neutral">Inativo</Badge>}
        <Icon name="chevronRight" size={18} />
      </div>
    </Link>
  );
}

export default function PatientsScreen() {
  const { data } = useStore();
  const [query, setQuery] = useState('');
  const [params, setParams] = useSearchParams();
  // "?novo=1" abre o cadastro (atalho da barra inferior e retomada de rascunho).
  const [open, setOpen] = useState(params.get('novo') === '1');
  useEffect(() => {
    if (params.get('novo') === '1') setOpen(true);
  }, [params]);
  const search = normalize(query);
  const digits = search.replace(/\D/g, '');

  const list = data.patients
    .filter((patient) => {
      if (!search) return true;
      return normalize(patient.name).includes(search) || (digits.length > 0 && patient.whatsapp.replace(/\D/g, '').includes(digits));
    })
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
      return a.name.localeCompare(b.name, 'pt-BR');
    });

  return (
    <>
      <PageHeader
        title="Pacientes"
        subtitle={`${data.patients.filter((p) => p.status === 'active').length} ativos · ${data.patients.length} no total`}
        actions={
          <Button icon="plus" onClick={() => setOpen(true)}>
            Novo paciente
          </Button>
        }
      />

      <div className="toolbar">
        <div className="search">
          <span className="search-icon">
            <Icon name="search" size={18} />
          </span>
          <input
            className="input"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar por nome ou WhatsApp"
            aria-label="Buscar paciente"
          />
        </div>
      </div>

      <div className="card">
        {list.length > 0 ? (
          <div className="list">
            {list.map((patient) => (
              <PatientRow key={patient.id} patient={patient} />
            ))}
          </div>
        ) : (
          <EmptyState icon="search" title="Nenhum paciente encontrado" text="Tente outro nome ou número." />
        )}
      </div>

      <PatientSheet
        open={open}
        onClose={() => {
          setOpen(false);
          if (params.has('novo')) setParams({}, { replace: true });
        }}
      />
    </>
  );
}
