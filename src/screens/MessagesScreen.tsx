import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Badge, Button, Card, EmptyState, Field, PageHeader, Segmented, Sheet, useToast } from '../components/ui';
import { Icon } from '../components/icons';
import { useStore } from '../lib/store';
import { waLink } from '../lib/dates';
import { PROCEDURE_SUGGESTIONS, uid } from '../lib/procedures';
import {
  contactLink,
  copyText,
  DEFAULT_SETTINGS,
  fillTemplate,
  fmtPhone,
  isValidPhone,
  messageSettings,
  normalizePhone,
  parseIncoming,
  waitReplyMessage,
} from '../lib/messages';
import type { MessageSettings, Patient, WaitlistEntry, WaitlistStatus } from '../lib/types';

type TemplateKey = 'waitAway' | 'waitReply' | 'birthdayDay' | 'birthdayMonth' | 'contactLink';

const TEMPLATES: { key: TemplateKey; title: string; hint: string }[] = [
  { key: 'waitReply', title: 'Resposta da lista de espera', hint: 'Abre na conversa de quem está na lista, quando você consegue atender.' },
  { key: 'birthdayDay', title: 'Aniversário, no dia', hint: 'Enviada pela tela inicial, no dia do aniversário.' },
  { key: 'birthdayMonth', title: 'Aniversário, no mês', hint: 'Enviada pela tela inicial, antes do dia.' },
];

const TEMPLATE_TITLES: Record<TemplateKey, string> = {
  waitAway: 'Mensagem de espera',
  waitReply: 'Resposta da lista de espera',
  birthdayDay: 'Aniversário, no dia',
  birthdayMonth: 'Aniversário, no mês',
  contactLink: 'Texto do link de contato',
};

const EXAMPLE = { name: 'Maria Souza', procedure: 'botox' };

/** "há 5 min", "há 2 h", "há 3 dias". */
function ago(iso: string): string {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (minutes < 60) return minutes <= 1 ? 'agora' : `há ${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.round(hours / 24);
  return days === 1 ? 'ontem' : `há ${days} dias`;
}

/**
 * Mensagens prontas do WhatsApp (conta comum): lista de espera dos períodos de muita procura, mensagem de espera
 * para colar na conversa, modelos de aniversário e o link de contato com o número do Dr. Lucas.
 */
export default function MessagesScreen() {
  const { data, dispatch } = useStore();
  const toast = useToast();
  const settings = messageSettings(data);
  const [params, setParams] = useSearchParams();
  const [adding, setAdding] = useState(params.get('novo') === '1');
  const [editing, setEditing] = useState<TemplateKey | null>(null);
  const [numberOpen, setNumberOpen] = useState(false);
  const [filter, setFilter] = useState<'open' | 'closed'>('open');

  useEffect(() => {
    if (params.get('novo') === '1') {
      setAdding(true);
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  const save = (patch: Partial<MessageSettings>) =>
    dispatch({ type: 'SAVE_SETTINGS', settings: { ...settings, ...patch, updatedAt: new Date().toISOString() } });

  const waiting = data.waitlist.filter((w) => w.status === 'waiting');
  const replied = data.waitlist.filter((w) => w.status === 'replied');
  const closed = data.waitlist.filter((w) => w.status === 'scheduled' || w.status === 'closed');
  // Quem chegou primeiro é respondido primeiro.
  const byArrival = (a: WaitlistEntry, b: WaitlistEntry) => a.createdAt.localeCompare(b.createdAt);
  const openList = [...waiting.sort(byArrival), ...replied.sort(byArrival)];
  const list = filter === 'open' ? openList : [...closed].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  async function copy(text: string, done: string) {
    toast((await copyText(text)) ? done : 'Não foi possível copiar. Selecione o texto e copie.');
  }

  const link = contactLink(settings);
  // Para a bio do Instagram: só o número, curto e limpo. A frase vai no link completo, para botões em que o endereço não aparece.
  // O bit.ly padrão só vale com o número e o texto padrão; se o Dr. Lucas mudar algum, volta ao wa.me até ele salvar outro link.
  const defaultShortStale =
    settings.shortLink === DEFAULT_SETTINGS.shortLink &&
    (settings.contactLink !== DEFAULT_SETTINGS.contactLink || normalizePhone(settings.clinicWhatsapp) !== DEFAULT_SETTINGS.clinicWhatsapp);
  const shortLink = defaultShortStale ? '' : settings.shortLink?.trim();
  const bioLink = shortLink || (settings.clinicWhatsapp ? `wa.me/${normalizePhone(settings.clinicWhatsapp)}` : '');
  const bioHref = /^https?:\/\//.test(bioLink) ? bioLink : `https://${bioLink}`;
  const [shortOpen, setShortOpen] = useState(false);

  return (
    <>
      <PageHeader
        title="Mensagens"
        subtitle={
          settings.clinicWhatsapp
            ? `Seu WhatsApp: ${fmtPhone(settings.clinicWhatsapp)} · ${waiting.length} ${waiting.length === 1 ? 'pessoa aguardando' : 'pessoas aguardando'}`
            : `${waiting.length} ${waiting.length === 1 ? 'pessoa aguardando' : 'pessoas aguardando'} resposta`
        }
        actions={
          <Button icon="plus" onClick={() => setAdding(true)}>
            Anotar na espera
          </Button>
        }
      />

      {!settings.clinicWhatsapp && (
        <div className="notice msg-setup">
          <Icon name="chat" size={18} />
          <span className="grow">Cadastre o seu número do WhatsApp para gerar o link de contato do Instagram e do site.</span>
          <button type="button" className="link" onClick={() => setNumberOpen(true)}>
            Cadastrar número
          </button>
        </div>
      )}

      <div className="home-grid">
        <div className="stack">
          <Card>
            <div className="card-head msg-waitlist-head">
              <h2 className="card-title">Lista de espera</h2>
              <Segmented
                ariaLabel="Filtrar lista de espera"
                value={filter}
                onChange={setFilter}
                options={[
                  { value: 'open', label: `Em aberto (${openList.length})` },
                  { value: 'closed', label: closed.length ? `Encerradas (${closed.length})` : 'Encerradas' },
                ]}
              />
            </div>
            {list.length > 0 ? (
              <div className="list">
                {list.map((entry) => (
                  <WaitlistRow key={entry.id} entry={entry} settings={settings} />
                ))}
              </div>
            ) : filter === 'open' ? (
              <EmptyState
                icon="chat"
                title="Ninguém aguardando resposta"
                text="Quando chegar mensagem de cliente que você não consegue responder na hora, copie a mensagem no WhatsApp e cole aqui em Anotar na espera."
                action={
                  <Button variant="secondary" icon="plus" onClick={() => setAdding(true)}>
                    Anotar na espera
                  </Button>
                }
              />
            ) : (
              <EmptyState icon="check" title="Nenhuma conversa encerrada" />
            )}
          </Card>
        </div>

        <div className="stack">
          <Card>
            <div className="card-head">
              <h2 className="card-title">Mensagem de espera</h2>
              <button type="button" className="link" onClick={() => setEditing('waitAway')}>
                Editar
              </button>
            </div>
            <div className="msg-body">
              <p className="small muted msg-lead">
                Para quem escreve quando você não consegue atender. Já pede o nome e o procedimento, para você anotar na lista de espera.
              </p>
              <div className="msg-preview">{settings.waitAway}</div>
              <div className="msg-actions">
                <Button icon="clipboard" onClick={() => void copy(settings.waitAway, 'Mensagem copiada. Agora cole na conversa do WhatsApp.')}>
                  Copiar mensagem
                </Button>
              </div>
              <details className="msg-howto">
                <summary>Atalho no teclado do iPhone e do iPad</summary>
                <p className="small muted">
                  O WhatsApp comum não responde sozinho. Com este atalho, você digita uma palavra e a mensagem inteira aparece.
                </p>
                <ol>
                  <li>Toque em Copiar mensagem, acima.</li>
                  <li>Abra Ajustes, depois Geral, Teclado e Substituição de Texto, e toque em +.</li>
                  <li>Em Frase, cole a mensagem. Em Atalho, escreva espera1 e toque em Salvar.</li>
                  <li>Na conversa do WhatsApp, digite espera1 e toque em espaço: a mensagem aparece pronta para enviar.</li>
                  <li>Quando a pessoa responder com o nome e o procedimento, toque e segure a mensagem dela, Copiar, e cole em Anotar na espera.</li>
                </ol>
                <p className="small muted">
                  O atalho vale nos aparelhos com o mesmo Apple ID. Se você mudar o texto aqui, refaça o atalho.
                </p>
              </details>
            </div>
          </Card>

          <Card>
            <div className="card-head">
              <h2 className="card-title">Modelos de mensagem</h2>
            </div>
            <div className="list">
              {TEMPLATES.map((template) => (
                <button key={template.key} type="button" className="row msg-template" onClick={() => setEditing(template.key)}>
                  <div className="row-main">
                    <div className="row-title">{template.title}</div>
                    <div className="row-sub msg-clamp">{fillTemplate(settings[template.key], EXAMPLE)}</div>
                  </div>
                  <div className="row-trail">
                    <span className="link">Editar</span>
                  </div>
                </button>
              ))}
            </div>
          </Card>

          <Card>
            <div className="card-head">
              <h2 className="card-title">Seu WhatsApp</h2>
              <button type="button" className="link" onClick={() => setNumberOpen(true)}>
                {settings.clinicWhatsapp ? 'Alterar' : 'Cadastrar'}
              </button>
            </div>
            {settings.clinicWhatsapp ? (
              <div className="msg-body">
                <div className="msg-number">{fmtPhone(settings.clinicWhatsapp)}</div>
                <p className="small muted msg-lead">
                  {shortLink ? 'Link para a bio do Instagram, já com a mensagem escrita:' : 'Link para a bio do Instagram:'}
                </p>
                <div className="msg-number msg-bio">{bioLink.replace(/^https?:\/\//, '')}</div>
                <div className="msg-actions">
                  <Button icon="clipboard" onClick={() => void copy(bioHref, 'Link da bio copiado.')}>
                    Copiar link da bio
                  </Button>
                  <Button variant="secondary" onClick={() => setShortOpen(true)}>
                    {shortLink ? 'Trocar link curto' : 'Usar link do bit.ly'}
                  </Button>
                </div>
                <p className="small muted msg-lead msg-gap">
                  Mensagem que a cliente já encontra escrita, pedindo o nome e o procedimento:
                </p>
                <div className="msg-preview msg-preview-sm">{settings.contactLink}</div>
                <div className="msg-actions">
                  <Button variant="secondary" icon="clipboard" onClick={() => void copy(link, 'Link com mensagem copiado.')}>
                    Copiar link com mensagem
                  </Button>
                  <Button variant="ghost" onClick={() => setEditing('contactLink')}>
                    Editar texto
                  </Button>
                </div>
              </div>
            ) : (
              <EmptyState
                icon="chat"
                title="Número não cadastrado"
                text="Com o número, o app monta o link de contato com a mensagem já escrita."
              />
            )}
          </Card>
        </div>
      </div>

      <WaitlistSheet open={adding} onClose={() => setAdding(false)} />
      <TemplateSheet
        key={editing ?? 'none'}
        templateKey={editing}
        value={editing ? settings[editing] : ''}
        onClose={() => setEditing(null)}
        onSave={(value) => {
          if (!editing) return;
          save({ [editing]: value });
          toast('Mensagem salva.');
          setEditing(null);
        }}
      />
      <ShortLinkSheet
        open={shortOpen}
        value={settings.shortLink ?? ''}
        fullLink={link}
        onCopyFull={() => void copy(link, 'Link com mensagem copiado. Cole no bit.ly.')}
        onClose={() => setShortOpen(false)}
        onSave={(value) => {
          save({ shortLink: value });
          toast(value ? 'Link curto salvo.' : 'Link curto removido.');
          setShortOpen(false);
        }}
      />
      <NumberSheet
        open={numberOpen}
        value={settings.clinicWhatsapp}
        onClose={() => setNumberOpen(false)}
        onSave={(value) => {
          save({ clinicWhatsapp: value });
          toast('Número salvo.');
          setNumberOpen(false);
        }}
      />
    </>
  );
}

const STATUS_BADGES: Record<WaitlistStatus, { tone: 'amber' | 'bronze' | 'green' | 'neutral'; label: string }> = {
  waiting: { tone: 'amber', label: 'Aguardando' },
  replied: { tone: 'bronze', label: 'Respondida' },
  scheduled: { tone: 'green', label: 'Agendada' },
  closed: { tone: 'neutral', label: 'Encerrada' },
};

function WaitlistRow({ entry, settings }: { entry: WaitlistEntry; settings: MessageSettings }) {
  const { data, dispatch } = useStore();
  const navigate = useNavigate();
  const toast = useToast();
  const badge = STATUS_BADGES[entry.status];
  const update = (patch: Partial<WaitlistEntry>) => dispatch({ type: 'UPDATE_WAITLIST', id: entry.id, patch });
  const open = entry.status === 'waiting' || entry.status === 'replied';

  /** Usa o cadastro com o mesmo WhatsApp ou cria um novo, e abre o novo agendamento com o procedimento anotado. */
  function schedule() {
    const phone = normalizePhone(entry.whatsapp);
    let patient = entry.patientId ? data.patients.find((p) => p.id === entry.patientId) : undefined;
    if (!patient && phone) patient = data.patients.find((p) => normalizePhone(p.whatsapp) === phone);
    if (!patient) {
      const created: Patient = {
        id: uid(),
        name: entry.name.trim(),
        birthDate: '',
        maritalStatus: '',
        occupation: '',
        cpf: '',
        rg: '',
        whatsapp: entry.whatsapp.trim(),
        phone: '',
        email: '',
        address: { cep: '', street: '', number: '', complement: '', district: '', city: '', state: '' },
        imageAuthorization: 'study',
        status: 'active',
        origin: 'new',
        photos: [],
        createdAt: new Date().toISOString(),
      };
      dispatch({ type: 'ADD_PATIENT', patient: created });
      toast(`${created.name} entrou na lista de pacientes.`);
      patient = created;
    }
    update({ status: 'scheduled', patientId: patient.id });
    navigate(`/agenda?novo=1&paciente=${patient.id}&obs=${encodeURIComponent(entry.procedure)}`);
  }

  return (
    <div className="row waitlist-row">
      <div className="row-main">
        <div className="row-title">
          {entry.name}
          <Badge tone={badge.tone}>{badge.label}</Badge>
        </div>
        <div className="row-sub">
          {[entry.procedure || 'Procedimento não informado', entry.whatsapp && fmtPhone(entry.whatsapp), `anotada ${ago(entry.createdAt)}`]
            .filter(Boolean)
            .join(' · ')}
        </div>
        {entry.message && <div className="row-sub waitlist-message">“{entry.message}”</div>}
        {entry.notes && <div className="row-sub waitlist-notes">{entry.notes}</div>}
        {entry.status === 'replied' && entry.repliedAt && <div className="row-sub">Respondida {ago(entry.repliedAt)}</div>}
        <div className="waitlist-actions">
          {open && entry.whatsapp && (
            <a
              className={`btn btn-sm ${entry.status === 'waiting' ? 'btn-primary' : 'btn-secondary'}`}
              href={waLink(entry.whatsapp, waitReplyMessage(settings, entry))}
              target="_blank"
              rel="noreferrer"
              onClick={() => update({ status: 'replied', repliedAt: new Date().toISOString() })}
            >
              <Icon name="chat" size={18} />
              {entry.status === 'waiting' ? 'Responder' : 'Responder de novo'}
            </a>
          )}
          {open && (
            <Button size="sm" variant="secondary" icon="calendar" onClick={schedule}>
              Agendar
            </Button>
          )}
          {open && (
            <Button size="sm" variant="ghost" onClick={() => update({ status: 'closed' })}>
              Encerrar
            </Button>
          )}
          {entry.status === 'scheduled' && entry.patientId && (
            <Button size="sm" variant="secondary" onClick={() => navigate(`/pacientes/${entry.patientId}`)}>
              Ver paciente
            </Button>
          )}
          {!open && (
            <Button size="sm" variant="ghost" onClick={() => update({ status: 'waiting' })}>
              Voltar para a espera
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

const EMPTY_ENTRY = { message: '', name: '', whatsapp: '', procedure: '', notes: '' };

/** Anotar quem escreveu no WhatsApp: colando a mensagem recebida, o nome, o procedimento e o número são preenchidos. */
function WaitlistSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { dispatch } = useStore();
  const toast = useToast();
  const [form, setForm] = useState(EMPTY_ENTRY);
  const [error, setError] = useState('');
  const set = (key: keyof typeof EMPTY_ENTRY, value: string) => setForm((current) => ({ ...current, [key]: value }));

  useEffect(() => {
    if (open) {
      setForm(EMPTY_ENTRY);
      setError('');
    }
  }, [open]);

  /** Ao colar a mensagem, preenche o que ela traz sem apagar o que já foi digitado. */
  function setMessage(message: string) {
    const found = parseIncoming(message);
    setForm((current) => ({
      ...current,
      message,
      name: current.name || found.name,
      procedure: current.procedure || found.procedure,
      whatsapp: current.whatsapp || found.whatsapp,
    }));
  }

  async function pasteMessage() {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim()) setMessage(text);
      else toast('Nada copiado. No WhatsApp, toque e segure a mensagem e escolha Copiar.');
    } catch {
      toast('Toque no campo da mensagem e escolha Colar.');
    }
  }

  function save() {
    if (!form.name.trim()) {
      setError('Informe o nome.');
      return;
    }
    if (form.whatsapp.trim() && !isValidPhone(form.whatsapp)) {
      setError('Confira o WhatsApp: DDD e número, como (66) 99999-0000.');
      return;
    }
    dispatch({
      type: 'ADD_WAITLIST',
      entry: {
        id: uid(),
        name: form.name.trim(),
        whatsapp: form.whatsapp.trim(),
        procedure: form.procedure.trim(),
        message: form.message.trim() || undefined,
        notes: form.notes.trim(),
        status: 'waiting',
        createdAt: new Date().toISOString(),
      },
    });
    toast(`${form.name.trim()} está na lista de espera.`);
    onClose();
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Anotar na lista de espera"
      subtitle="Cole a mensagem recebida no WhatsApp ou preencha à mão"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Voltar
          </Button>
          <Button onClick={save}>Anotar</Button>
        </>
      }
    >
      <div className="form">
        <Field
          label="Mensagem recebida"
          hint="No WhatsApp, toque e segure a mensagem e escolha Copiar. Pela frase do link, o nome e o procedimento já vêm preenchidos."
        >
          <textarea
            className="textarea"
            rows={3}
            value={form.message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Olá, Dr. Lucas! Meu nome é ... e tenho interesse em ..."
          />
        </Field>
        <div>
          <Button size="sm" variant="secondary" icon="clipboard" onClick={() => void pasteMessage()}>
            Colar mensagem copiada
          </Button>
        </div>
        <Field label="Nome">
          <input
            className="input"
            value={form.name}
            onChange={(e) => set('name', e.target.value)}
            placeholder="Nome da pessoa"
            autoComplete="off"
          />
        </Field>
        <Field label="WhatsApp" hint="O número aparece no alto da conversa de quem não está nos seus contatos.">
          <input
            className="input"
            type="tel"
            inputMode="tel"
            value={form.whatsapp}
            onChange={(e) => set('whatsapp', e.target.value)}
            placeholder="(66) 99999-0000"
            autoComplete="off"
          />
        </Field>
        <Field label="Procedimento desejado">
          <input
            className="input"
            value={form.procedure}
            onChange={(e) => set('procedure', e.target.value)}
            placeholder="Ex.: Botox"
            autoComplete="off"
          />
        </Field>
        <div className="chips-wrap">
          {PROCEDURE_SUGGESTIONS.map((name) => (
            <button
              key={name}
              type="button"
              className={`chip ${form.procedure === name ? 'active' : ''}`}
              onClick={() => set('procedure', name)}
            >
              {name}
            </button>
          ))}
        </div>
        <Field label="Observação" hint="Opcional. Ex.: já é paciente, quer saber o valor da promoção.">
          <textarea className="textarea" rows={2} value={form.notes} onChange={(e) => set('notes', e.target.value)} />
        </Field>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Sheet>
  );
}

function TemplateSheet({
  templateKey,
  value,
  onClose,
  onSave,
}: {
  templateKey: TemplateKey | null;
  value: string;
  onClose: () => void;
  onSave: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  if (!templateKey) return null;
  const usesFields = templateKey !== 'waitAway' && templateKey !== 'contactLink';
  const fields = templateKey === 'waitReply' ? '{nome} e {procedimento}' : '{nome}';

  return (
    <Sheet
      open
      onClose={onClose}
      title={TEMPLATE_TITLES[templateKey]}
      subtitle={usesFields ? `${fields} são trocados pelos dados de cada pessoa na hora do envio.` : undefined}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Voltar
          </Button>
          <Button onClick={() => onSave(text.trim() || DEFAULT_SETTINGS[templateKey])} disabled={!text.trim()}>
            Salvar mensagem
          </Button>
        </>
      }
    >
      <div className="form">
        <Field label="Mensagem">
          <textarea
            className="textarea msg-textarea"
            rows={templateKey === 'waitAway' ? 12 : 6}
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </Field>
        {usesFields && (
          <div className="hstack msg-insert">
            <span className="small muted">Inserir:</span>
            <button type="button" className="chip" onClick={() => setText((t) => `${t}{nome}`)}>
              {'{nome}'}
            </button>
            {templateKey === 'waitReply' && (
              <button type="button" className="chip" onClick={() => setText((t) => `${t}{procedimento}`)}>
                {'{procedimento}'}
              </button>
            )}
          </div>
        )}
        {usesFields && (
          <Field label="Como fica para a paciente Maria Souza">
            <div className="msg-preview">{fillTemplate(text, EXAMPLE)}</div>
          </Field>
        )}
        {text !== DEFAULT_SETTINGS[templateKey] && (
          <button type="button" className="link msg-restore" onClick={() => setText(DEFAULT_SETTINGS[templateKey])}>
            Voltar ao texto padrão
          </button>
        )}
      </div>
    </Sheet>
  );
}

function NumberSheet({
  open,
  value,
  onClose,
  onSave,
}: {
  open: boolean;
  value: string;
  onClose: () => void;
  onSave: (value: string) => void;
}) {
  const [number, setNumber] = useState(value ? fmtPhone(value) : '');
  const [error, setError] = useState('');
  useEffect(() => {
    if (open) {
      setNumber(value ? fmtPhone(value) : '');
      setError('');
    }
  }, [open, value]);

  function save() {
    if (!isValidPhone(number)) {
      setError('Informe o DDD e o número, como (66) 99999-0000.');
      return;
    }
    onSave(normalizePhone(number));
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Seu WhatsApp"
      subtitle="O número que atende as clientes"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Voltar
          </Button>
          <Button onClick={save}>Salvar número</Button>
        </>
      }
    >
      <div className="form">
        <Field
          label="WhatsApp do Dr. Lucas"
          hint="As mensagens prontas abrem no WhatsApp deste aparelho. O número serve para o link de contato do Instagram e do site."
        >
          <input
            className="input"
            type="tel"
            inputMode="tel"
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            placeholder="(66) 99999-0000"
            autoComplete="off"
          />
        </Field>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Sheet>
  );
}

/** Link encurtado no bit.ly para o link com a mensagem: o app só guarda e mostra o endereço criado lá. */
function ShortLinkSheet({
  open,
  value,
  fullLink,
  onCopyFull,
  onClose,
  onSave,
}: {
  open: boolean;
  value: string;
  fullLink: string;
  onCopyFull: () => void;
  onClose: () => void;
  onSave: (value: string) => void;
}) {
  const [text, setText] = useState(value);
  const [error, setError] = useState('');
  useEffect(() => {
    if (open) {
      setText(value);
      setError('');
    }
  }, [open, value]);

  function save() {
    const clean = text.trim().replace(/^https?:\/\//, '').replace(/\/$/, '');
    if (clean && !/^[\w.-]+\.[a-z]{2,}\/\S+$/i.test(clean)) {
      setError('Cole o link criado no bit.ly, como bit.ly/drlucas-whatsapp.');
      return;
    }
    onSave(clean ? `https://${clean}` : '');
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Link curto do bit.ly"
      subtitle="Para a bio do Instagram, com a mensagem já escrita"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Voltar
          </Button>
          <Button onClick={save}>Salvar link</Button>
        </>
      }
    >
      <div className="form">
        <ol className="msg-steps">
          <li>
            Copie o link com a mensagem.{' '}
            <button type="button" className="link" onClick={onCopyFull}>
              Copiar link com mensagem
            </button>
          </li>
          <li>Em bitly.com, entre na conta e crie um link novo, colando o link com mensagem como destino.</li>
          <li>Personalize o final do link como drlucas-whatsapp, ou outro nome que esteja livre, e crie o link.</li>
          <li>Copie o link criado e cole aqui embaixo.</li>
        </ol>
        <div className="msg-link">{fullLink}</div>
        <Field label="Link do bit.ly" hint="Se você mudar o número ou a mensagem, crie um link novo no bit.ly e troque aqui.">
          <input
            className="input"
            type="url"
            inputMode="url"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="bit.ly/drlucas-whatsapp"
            autoComplete="off"
            autoCapitalize="off"
          />
        </Field>
        {value && (
          <button type="button" className="link msg-restore" onClick={() => onSave('')}>
            Voltar a usar wa.me sem mensagem
          </button>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Sheet>
  );
}
