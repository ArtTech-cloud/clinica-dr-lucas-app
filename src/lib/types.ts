/**
 * Autorização de imagem do termo de consentimento: "public" = autoriza o uso para fins educativos e de divulgação
 * profissional; "study" = não autoriza (as fotos ficam só no prontuário).
 */
export type ImageAuthorization = 'study' | 'public';
export type PatientStatus = 'active' | 'inactive';
export type PatientOrigin = 'new' | 'paper';
export type MaritalStatus = 'single' | 'married' | 'stable_union' | 'divorced' | 'widowed';

export type YesNo = 'yes' | 'no' | '';

/** Perguntas de Sim ou Não da ficha de anamnese de toxina botulínica, com campo de detalhe quando a resposta é Sim. */
export type HealthQuestion = 'disease' | 'medications' | 'allergies' | 'previousToxin' | 'adverseReaction' | 'recentFacial';

/** "Possui histórico de", na ficha de anamnese de toxina botulínica. */
export type HealthCondition =
  | 'diabetes'
  | 'hypertension'
  | 'neurological'
  | 'autoimmune'
  | 'coagulation'
  | 'pregnancy'
  | 'breastfeeding';

/** Anamnese: campos pedidos pelo Dr. Lucas e os da ficha impressa de toxina botulínica. */
export interface Anamnese {
  /** Respostas Sim ou Não da ficha. Sem resposta = não perguntado. */
  answers: Partial<Record<HealthQuestion | HealthCondition, YesNo>>;
  /** Possui alguma doença? Qual. */
  disease: string;
  /** Já realizou aplicação de toxina botulínica? Quando. */
  previousToxin: string;
  /** Já apresentou reação adversa a procedimentos estéticos? Qual. */
  adverseReaction: string;
  /** Realizou algum procedimento facial recente? Qual. */
  recentFacial: string;
  /** Data em que o termo de ciência foi assinado no papel (AAAA-MM-DD), ou vazio. */
  consentSignedAt: string;
  /** Queixa principal. */
  complaint: string;
  /** Histórico alérgico (quais alergias). */
  allergies: string;
  /** Uso contínuo de medicamentos (quais). */
  medications: string;
  /** Já fez algum procedimento? Se sim, qual. */
  previousProcedures: string;
  /** Alimentação. */
  diet: string;
  /** Horas de sono. */
  sleep: string;
  /** Ingestão de água. */
  water: string;
  notes: string;
  updatedAt?: string;
}

export interface Address {
  cep: string;
  street: string;
  number: string;
  complement: string;
  district: string;
  city: string;
  state: string;
}

export type PhotoKind = 'before' | 'after' | 'montage';

export interface Photo {
  id: string;
  kind: PhotoKind;
  /** Data a que a foto se refere (informada manualmente nas fotos antigas). */
  date: string;
  src: string;
}

export interface Patient {
  id: string;
  name: string;
  /** AAAA-MM-DD, ou vazio quando desconhecida. */
  birthDate: string;
  maritalStatus: MaritalStatus | '';
  occupation: string;
  /** Documentos de identificação. */
  cpf: string;
  rg: string;
  /** Contatos. */
  whatsapp: string;
  /** Outro telefone para contato, além do WhatsApp. */
  phone: string;
  email: string;
  address: Address;
  imageAuthorization: ImageAuthorization;
  status: PatientStatus;
  /** "paper" = lançado a partir de ficha manuscrita. */
  origin: PatientOrigin;
  anamnese?: Anamnese;
  /** Dia (AAAA-MM-DD) em que a mensagem de aniversário foi aberta no WhatsApp pela última vez. */
  birthdayGreetedAt?: string;
  /** Fotos avulsas, sem atendimento registrado (fotos antigas importadas). */
  photos: Photo[];
  createdAt: string;
}

/** Ponto marcado no mapa de aplicação (coordenadas no desenho do rosto, 200 x 260). */
export interface ApplicationPoint {
  id: string;
  x: number;
  y: number;
  /** Unidades aplicadas no ponto. */
  units: number;
}

export type PaymentMethod = 'credit' | 'debit' | 'pix' | 'cash' | 'promissory';
export type PaymentStatus = 'paid' | 'pending';

export interface Payment {
  /** Valor cobrado. */
  amount: number;
  method: PaymentMethod;
  status: PaymentStatus;
  /** Valor de entrada, apenas na duplicata. */
  downPayment: number;
  /** Dia em que o saldo pendente foi quitado. */
  settledAt?: string;
  /** Forma usada para quitar o saldo pendente. */
  settledMethod?: PaymentMethod;
}

export interface Procedure {
  id: string;
  patientId: string;
  date: string;
  /** Procedimento realizado, em texto livre (pode reunir mais de um). */
  name: string;
  complaint: string;
  /** Marca do produto. */
  product: string;
  /** Número do lote. */
  lot: string;
  dilutionMl: number;
  /** Data da diluição. */
  dilutionDate: string;
  /** Data de validade. */
  expiry: string;
  /** Total de unidades aplicadas. */
  units: number;
  /** Quantidade aplicada, em ml. */
  quantityMl: number;
  /** Pontos marcados no mapa de aplicação. */
  points: ApplicationPoint[];
  /** Regiões tratadas (ficha de toxina: testa, glabela, pés de galinha...). */
  regions: string[];
  /** Termo de consentimento do procedimento assinado no papel. */
  consentSigned: boolean;
  notes: string;
  photos: Photo[];
  payment: Payment;
  /** Número de sessões contratadas no pacote (0 para atendimento avulso). */
  packageTotal: number;
  /** Número desta sessão dentro do pacote (0 para atendimento avulso). */
  packageSession: number;
  /** Atendimento que abriu o pacote ao qual esta sessão pertence. */
  packageId?: string;
  /**
   * Descrição do pacote, só no atendimento que o abriu. Pode reunir procedimentos diferentes,
   * como "2 botox + 2 preenchimento labial". Vazio = usa o nome do procedimento.
   */
  packageName?: string;
  /** Valor combinado por sessão do pacote, sugerido ao registrar cada sessão. O pacote é pago por sessão. */
  packageSessionPrice?: number;
  /** Data em que o pacote foi encerrado antes do fim (por exemplo, desistência). Só no atendimento que o abriu. */
  packageClosedAt?: string;
  returnDays: 15 | 20;
  returnAppointmentId?: string;
  /** Histórico lançado de ficha de papel, sem dados de pagamento. */
  historic: boolean;
  createdAt: string;
}

export type AppointmentType = 'evaluation' | 'procedure' | 'return';
export type AppointmentStatus = 'scheduled' | 'done' | 'cancelled' | 'no_show';

export interface Appointment {
  id: string;
  patientId: string;
  /** AAAA-MM-DD */
  date: string;
  /** HH:mm */
  time: string;
  type: AppointmentType;
  status: AppointmentStatus;
  notes: string;
  /** Procedimento registrado a partir deste agendamento, ou que gerou o retorno. */
  procedureId?: string;
}

/**
 * Número do WhatsApp do Dr. Lucas e modelos de mensagem pronta. Um registro só (id "principal"),
 * sincronizado entre o iPad e o iPhone. Nos modelos, {nome} e {procedimento} são trocados na hora do envio.
 */
export interface MessageSettings {
  id: string;
  /** WhatsApp da clínica, com DDD. */
  clinicWhatsapp: string;
  /** Aniversário, no próprio dia. */
  birthdayDay: string;
  /** Aniversário, no começo do mês (antes do dia). */
  birthdayMonth: string;
  /** Mensagem de espera para colar na conversa nos períodos de muita procura (WhatsApp comum, sem resposta automática). */
  waitAway: string;
  /** Resposta a quem está na lista de espera, quando o Dr. Lucas consegue atender. */
  waitReply: string;
  /** Texto já escrito no link de contato (Instagram, site), para a cliente mandar nome e procedimento. */
  contactLink: string;
  /** Link encurtado (por exemplo, bit.ly) que leva ao link com a mensagem, para a bio do Instagram. */
  shortLink?: string;
  updatedAt: string;
}

export type WaitlistStatus = 'waiting' | 'replied' | 'scheduled' | 'closed';

/** Pessoa que escreveu no WhatsApp num período de muita procura e aguarda resposta. */
export interface WaitlistEntry {
  id: string;
  name: string;
  whatsapp: string;
  /** Procedimento desejado, como a pessoa contou. */
  procedure: string;
  /** Mensagem recebida, colada do WhatsApp. */
  message?: string;
  notes: string;
  status: WaitlistStatus;
  /** Quando a resposta foi aberta no WhatsApp. */
  repliedAt?: string;
  /** Paciente cadastrado a partir da lista, ao agendar. */
  patientId?: string;
  createdAt: string;
}

export interface StoreData {
  patients: Patient[];
  procedures: Procedure[];
  appointments: Appointment[];
  /** Configuração das mensagens (no máximo um registro). */
  settings: MessageSettings[];
  waitlist: WaitlistEntry[];
}
