import { Sheet } from './ui';
import { MONTHS_LONG, fromKey } from '../lib/dates';
import type { Patient } from '../lib/types';

const blank = (value: string, size = 24) => value || '_'.repeat(size);

/** "07/12/1988" a partir de "1988-12-07". */
const brDate = (key: string) => (key ? key.split('-').reverse().join('/') : '');

/**
 * Termo de consentimento para procedimento estético, com o texto do termo impresso do Dr. Lucas,
 * já preenchido com os dados do paciente, o procedimento e a autorização de imagem do cadastro.
 */
export function ConsentTermSheet({
  open,
  onClose,
  patient,
  procedureName,
  date,
}: {
  open: boolean;
  onClose: () => void;
  patient: Patient;
  procedureName: string;
  date: string;
}) {
  const d = fromKey(date);
  const authorized = patient.imageAuthorization === 'public';
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Termo de consentimento"
      subtitle="Para procedimento estético"
    >
      <div className="term">
        <p>
          Eu, <b>{blank(patient.name, 36)}</b>, CPF: <b>{blank(patient.cpf, 18)}</b>, data de nascimento:{' '}
          <b>{blank(brDate(patient.birthDate), 10)}</b>.
        </p>
        <p>
          Declaro que fui devidamente informado(a) sobre o procedimento estético que será realizado, seus objetivos, benefícios,
          possíveis desconfortos, cuidados necessários e eventuais riscos.
        </p>
        <h3>Procedimento realizado</h3>
        <p>
          <b>{blank(procedureName, 36)}</b>
        </p>
        <p>Declaro que:</p>
        <ul>
          <li>Recebi orientações claras sobre o procedimento e tive oportunidade de esclarecer todas as minhas dúvidas;</li>
          <li>
            Informei corretamente meu histórico de saúde, uso de medicamentos, alergias, doenças pré-existentes e demais informações
            relevantes;
          </li>
          <li>Estou ciente de que os resultados podem variar de pessoa para pessoa;</li>
          <li>Comprometo-me a seguir todas as orientações pré e pós-procedimento fornecidas pelo profissional responsável;</li>
          <li>Estou ciente de que poderão ocorrer efeitos temporários como vermelhidão, sensibilidade, inchaço, ardência ou hematomas.</li>
        </ul>
        <h3>Autorização de imagem (opcional)</h3>
        <p>
          ({authorized ? 'X' : ' '}) AUTORIZO &nbsp; ({authorized ? ' ' : 'X'}) NÃO AUTORIZO
        </p>
        <p>
          O uso de imagens/fotos do procedimento para fins educativos e de divulgação profissional, preservando minha identidade quando
          necessário.
        </p>
        <p>Por estar de acordo, assino o presente termo.</p>
        <p>
          São Félix do Araguaia – MT, {d.getDate()} de {MONTHS_LONG[d.getMonth()]} de {d.getFullYear()}.
        </p>
        <div className="term-signs">
          <span>Assinatura do(a) Cliente</span>
          <span>Lucas Barbosa Silva · Profissional Responsável</span>
        </div>
        <p className="small muted">A marcação de autorização vem do cadastro do paciente. Se o paciente marcar outra opção no papel, ajuste no prontuário.</p>
      </div>
    </Sheet>
  );
}
