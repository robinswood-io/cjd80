export type FormStatus = 'draft' | 'published' | 'closed';
export type FormStatusFilter = FormStatus | 'all';
export type FormDialogMode = 'create' | 'edit';
export type QuestionType =
  | 'text'
  | 'textarea'
  | 'email'
  | 'phone'
  | 'number'
  | 'date'
  | 'select'
  | 'radio'
  | 'multiselect'
  | 'checkbox'
  | 'rating';

export interface QuestionOption {
  label: string;
  value: string;
}

export interface SurveyQuestion {
  id?: string;
  label: string;
  description?: string | null;
  type: QuestionType;
  required: boolean;
  options: QuestionOption[];
  orderIndex?: number;
}

export interface SurveyFormSummary {
  id: string;
  slug: string;
  title: string;
  description?: string | null;
  status: FormStatus;
  version: number;
  collectRespondentInfo: boolean;
  allowMultipleSubmissions: boolean;
  successMessage?: string | null;
  expiresAt?: string | null;
  requireConsent: boolean;
  consentText?: string | null;
  retentionDays?: number | null;
  createdAt?: string;
  updatedAt?: string;
  responseCount: number;
  questionCount: number;
  publicUrl: string;
}

export interface SurveyFormDetail extends SurveyFormSummary {
  questions: SurveyQuestion[];
}

export interface ResponsesPayload {
  columns: { key: string; label: string; type: string }[];
  rows: Record<string, unknown>[];
}

export interface QuestionSummary {
  questionId: string;
  label: string;
  type: QuestionType;
  chartType: 'bar' | 'pie' | 'number' | 'text';
  totalAnswered: number;
  options?: { value: string; label: string; count: number; percent: number }[];
  numeric?: { average: number; min: number | null; max: number | null };
  samples?: string[];
}

export interface StatsPayload {
  totalResponses: number;
  lastResponseAt?: string | null;
  responsesByDay: { date: string; count: number }[];
  questionSummaries: QuestionSummary[];
}

export type EditableForm = Omit<
  SurveyFormDetail,
  'id' | 'createdAt' | 'updatedAt' | 'responseCount' | 'questionCount' | 'publicUrl'
>;

export const questionTypes: { value: QuestionType; label: string; needsOptions?: boolean }[] = [
  { value: 'text', label: 'Texte court' },
  { value: 'textarea', label: 'Texte long' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Téléphone' },
  { value: 'number', label: 'Nombre' },
  { value: 'date', label: 'Date' },
  { value: 'select', label: 'Liste déroulante', needsOptions: true },
  { value: 'radio', label: 'Choix unique', needsOptions: true },
  { value: 'multiselect', label: 'Choix multiple', needsOptions: true },
  { value: 'checkbox', label: 'Oui / non' },
  { value: 'rating', label: 'Note 1 à 5' },
];

export const quickQuestionTypes: readonly QuestionType[] = [
  'text',
  'textarea',
  'email',
  'select',
  'radio',
  'multiselect',
  'rating',
];

export const optionQuestionTypes = new Set<QuestionType>(['select', 'radio', 'multiselect']);

export function toFormStatus(value: string): FormStatus {
  switch (value) {
    case 'draft':
    case 'published':
    case 'closed':
      return value;
    default:
      return 'draft';
  }
}

export function toFormStatusFilter(value: string): FormStatusFilter {
  return value === 'all' ? 'all' : toFormStatus(value);
}

export function toQuestionType(value: string): QuestionType {
  switch (value) {
    case 'text':
    case 'textarea':
    case 'email':
    case 'phone':
    case 'number':
    case 'date':
    case 'select':
    case 'radio':
    case 'multiselect':
    case 'checkbox':
    case 'rating':
      return value;
    default:
      return 'text';
  }
}

export const formTemplates: Record<
  string,
  { label: string; description: string; form: EditableForm }
> = {
  satisfaction: {
    label: 'Satisfaction événement',
    description: 'Collecter un retour qualitatif et une note après un événement.',
    form: {
      title: 'Satisfaction événement',
      slug: 'satisfaction-evenement',
      description: 'Merci de nous aider à améliorer nos prochains événements.',
      status: 'draft',
      version: 1,
      collectRespondentInfo: false,
      allowMultipleSubmissions: false,
      successMessage: 'Merci pour votre retour.',
      expiresAt: null,
      requireConsent: true,
      consentText: 'J’accepte que mes réponses soient collectées pour améliorer les événements.',
      retentionDays: 365,
      questions: [
        {
          label: 'Note globale de l’événement',
          type: 'rating',
          required: true,
          options: [],
          orderIndex: 0,
        },
        {
          label: 'Ce que vous avez le plus apprécié',
          type: 'textarea',
          required: false,
          options: [],
          orderIndex: 1,
        },
        {
          label: 'Une amélioration prioritaire',
          type: 'textarea',
          required: false,
          options: [],
          orderIndex: 2,
        },
      ],
    },
  },
  vote: {
    label: 'Vote interne',
    description: 'Préparer une consultation nominative avec choix unique.',
    form: {
      title: 'Vote interne',
      slug: 'vote-interne',
      description: 'Questionnaire de vote réservé aux membres concernés.',
      status: 'draft',
      version: 1,
      collectRespondentInfo: true,
      allowMultipleSubmissions: false,
      successMessage: 'Votre vote a bien été enregistré.',
      expiresAt: null,
      requireConsent: true,
      consentText:
        'Je confirme l’exactitude de mon vote et accepte son traitement dans le cadre de cette consultation.',
      retentionDays: 365,
      questions: [
        {
          label: 'Votre choix',
          type: 'radio',
          required: true,
          options: [
            { label: 'Option A', value: 'option-a' },
            { label: 'Option B', value: 'option-b' },
            { label: 'Abstention', value: 'abstention' },
          ],
          orderIndex: 0,
        },
        {
          label: 'Commentaire optionnel',
          type: 'textarea',
          required: false,
          options: [],
          orderIndex: 1,
        },
      ],
    },
  },
  diagnostic: {
    label: 'Diagnostic membre',
    description: 'Qualifier les besoins et priorités d’un membre.',
    form: {
      title: 'Diagnostic membre',
      slug: 'diagnostic-membre',
      description: 'Recueil structuré des besoins, attentes et priorités d’un membre.',
      status: 'draft',
      version: 1,
      collectRespondentInfo: true,
      allowMultipleSubmissions: false,
      successMessage: 'Merci, vos réponses ont bien été enregistrées.',
      expiresAt: null,
      requireConsent: true,
      consentText:
        'J’accepte que mes réponses soient utilisées pour préparer un accompagnement personnalisé.',
      retentionDays: 730,
      questions: [
        {
          label: 'Sujet prioritaire du moment',
          type: 'select',
          required: true,
          options: [
            { label: 'Croissance', value: 'croissance' },
            { label: 'RH', value: 'rh' },
            { label: 'Organisation', value: 'organisation' },
            { label: 'Finance', value: 'finance' },
            { label: 'Autre', value: 'autre' },
          ],
          orderIndex: 0,
        },
        {
          label: 'Décrivez votre besoin',
          type: 'textarea',
          required: true,
          options: [],
          orderIndex: 1,
        },
        {
          label: 'Niveau d’urgence',
          type: 'rating',
          required: false,
          options: [],
          orderIndex: 2,
        },
      ],
    },
  },
};

export const emptyForm: EditableForm = {
  title: '',
  slug: '',
  description: '',
  status: 'draft',
  version: 1,
  collectRespondentInfo: false,
  allowMultipleSubmissions: true,
  successMessage: 'Merci, votre réponse a bien été enregistrée.',
  expiresAt: null,
  requireConsent: false,
  consentText:
    'J’accepte que mes réponses soient collectées et traitées dans le cadre de ce formulaire.',
  retentionDays: null,
  questions: [
    { label: 'Votre avis général', type: 'textarea', required: true, options: [], orderIndex: 0 },
    { label: 'Note globale', type: 'rating', required: false, options: [], orderIndex: 1 },
  ],
};

export function statusLabel(status: FormStatus): string {
  if (status === 'published') return 'Publié';
  if (status === 'closed') return 'Fermé';
  return 'Brouillon';
}

export function statusVariant(status: FormStatus): 'default' | 'secondary' | 'destructive' {
  if (status === 'published') return 'default';
  if (status === 'closed') return 'destructive';
  return 'secondary';
}

export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

export function optionValue(label: string): string {
  return slugify(label) || String(Date.now());
}

function suggestAvailableSlug(baseSlug: string, existingSlugs: string[]): string {
  const normalized = slugify(baseSlug || 'formulaire');
  const taken = new Set(existingSlugs.map((slug) => slugify(slug)));
  if (!taken.has(normalized)) return normalized;

  let suffix = 2;
  while (suffix < 1000) {
    const suffixText = `-${suffix}`;
    const candidate = `${normalized.slice(0, 120 - suffixText.length)}${suffixText}`;
    if (!taken.has(candidate)) return candidate;
    suffix += 1;
  }

  return `${normalized.slice(0, 112)}-${Date.now().toString().slice(-6)}`;
}

export function formatValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (Array.isArray(value)) return value.join(', ');
  if (typeof value === 'boolean') return value ? 'Oui' : 'Non';
  if (typeof value === 'object') return JSON.stringify(value);
  if (
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'bigint' ||
    typeof value === 'symbol'
  ) {
    return String(value);
  }
  return '—';
}

export function questionTypeLabel(type: QuestionType): string {
  return questionTypes.find((questionType) => questionType.value === type)?.label ?? type;
}

export function defaultOptionsForType(type: QuestionType): QuestionOption[] {
  if (!optionQuestionTypes.has(type)) return [];
  return [
    { label: 'Option 1', value: 'option-1' },
    { label: 'Option 2', value: 'option-2' },
  ];
}

export function defaultQuestionForType(type: QuestionType, orderIndex: number): SurveyQuestion {
  const labels: Record<QuestionType, string> = {
    text: 'Question courte',
    textarea: 'Question ouverte',
    email: 'Adresse email',
    phone: 'Téléphone',
    number: 'Nombre',
    date: 'Date',
    select: 'Choisissez une option',
    radio: 'Choisissez une réponse',
    multiselect: 'Choisissez une ou plusieurs réponses',
    checkbox: 'Confirmation',
    rating: 'Note globale',
  };

  return {
    label: labels[type],
    type,
    required: type === 'email',
    options: defaultOptionsForType(type),
    orderIndex,
  };
}

export function validateEditableForm(form: EditableForm, existingSlugs: string[] = []) {
  const errors: string[] = [];
  const warnings: string[] = [];
  const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
  const normalizedSlug = slugify(form.slug);
  const slugSuggestion = normalizedSlug
    ? suggestAvailableSlug(normalizedSlug, existingSlugs)
    : null;
  const hasSlugConflict = Boolean(
    normalizedSlug && slugSuggestion && slugSuggestion !== normalizedSlug,
  );

  if (!form.title.trim()) errors.push('Ajoutez un titre au formulaire.');
  if (!form.slug.trim()) errors.push('Renseignez un slug public.');
  else if (!slugPattern.test(form.slug.trim()))
    errors.push('Le slug doit contenir uniquement minuscules, chiffres et tirets.');
  else if (hasSlugConflict)
    errors.push(
      `L’URL /forms/${normalizedSlug} est déjà utilisée. Utilisez /forms/${slugSuggestion}.`,
    );
  if (form.questions.length === 0) errors.push('Ajoutez au moins une question.');

  form.questions.forEach((question, index) => {
    if (!question.label.trim()) errors.push(`Question ${index + 1} : ajoutez un libellé.`);
    if (optionQuestionTypes.has(question.type)) {
      const validOptions = (question.options ?? []).filter((option) => option.label.trim());
      if (validOptions.length < 2)
        errors.push(`Question ${index + 1} : ajoutez au moins deux options.`);
    }
  });

  if (form.requireConsent && !form.consentText?.trim())
    errors.push('Ajoutez un texte de consentement RGPD.');
  if (
    form.retentionDays !== null &&
    form.retentionDays !== undefined &&
    (form.retentionDays < 1 || form.retentionDays > 3650)
  ) {
    errors.push('La durée de rétention doit être comprise entre 1 et 3650 jours.');
  }

  if (!form.description?.trim())
    warnings.push('Ajoutez une description courte pour contextualiser le formulaire public.');
  if (form.collectRespondentInfo && !form.requireConsent)
    warnings.push('La collecte nom/email devrait être accompagnée d’un consentement RGPD.');
  if (form.status === 'published' && errors.length === 0)
    warnings.push('Le formulaire sera visible publiquement dès l’enregistrement.');

  const checks = [
    Boolean(form.title.trim()),
    Boolean(form.slug.trim() && slugPattern.test(form.slug.trim())),
    form.questions.length > 0,
    form.questions.every((question) => question.label.trim()),
    form.questions.every(
      (question) =>
        !optionQuestionTypes.has(question.type) ||
        (question.options ?? []).filter((option) => option.label.trim()).length >= 2,
    ),
    !form.requireConsent || Boolean(form.consentText?.trim()),
    Boolean(form.successMessage?.trim()),
  ];
  const completion = Math.round((checks.filter(Boolean).length / checks.length) * 100);

  return {
    errors,
    warnings,
    completion,
    slugSuggestion: hasSlugConflict ? slugSuggestion : null,
  };
}
