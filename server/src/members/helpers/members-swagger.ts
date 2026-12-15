export const PROPOSE_MEMBER_BODY_SCHEMA = {
  type: 'object',
  properties: {
    firstName: { type: 'string', example: 'Jean' },
    lastName: { type: 'string', example: 'Dupont' },
    email: { type: 'string', format: 'email', example: 'jean.dupont@example.com' },
    company: { type: 'string', example: 'Entreprise SAS' },
    phone: { type: 'string', example: '+33612345678' },
    proposedBy: { type: 'string', example: 'Pierre Martin' },
  },
  required: ['firstName', 'lastName', 'email'],
};

export const CREATE_MEMBER_BODY_SCHEMA = {
  type: 'object',
  properties: {
    firstName: { type: 'string', example: 'Jean' },
    lastName: { type: 'string', example: 'Dupont' },
    email: { type: 'string', format: 'email', example: 'jean.dupont@example.com' },
    company: { type: 'string', example: 'Entreprise SAS' },
    department: { type: 'string', example: 'Hauts-de-France' },
    city: { type: 'string', example: 'Amiens' },
    postalCode: { type: 'string', example: '80000' },
    epci: { type: 'string', example: 'CA Amiens Métropole' },
    prospectionStatus: {
      type: 'string',
      enum: ['2027', 'Refusé', 'A contacter', 'RDV prévu', 'Intérêt - à relancer', ''],
      example: 'A contacter',
    },
    firstContactDate: { type: 'string', format: 'date', example: '2026-01-15' },
    meetingDate: { type: 'string', format: 'date', example: '2026-02-20' },
    sector: { type: 'string', example: 'Services aux entreprises' },
    phone: { type: 'string', example: '+33612345678' },
    role: { type: 'string', example: 'Directeur' },
    cjdRole: { type: 'string', example: 'president' },
    notes: { type: 'string', example: 'Notes additionnelles' },
    status: { type: 'string', enum: ['active', 'proposed'], default: 'active' },
    proposedBy: { type: 'string', format: 'email', example: 'parrain@example.com' },
  },
  required: ['firstName', 'lastName', 'email'],
};

export const BULK_EMAILS_SCHEMA = {
  type: 'object',
  properties: {
    emails: { type: 'array', items: { type: 'string', format: 'email' }, example: ['a@b.com', 'c@d.com'] },
  },
  required: ['emails'],
};

export const BULK_SUBSCRIPTION_BODY_SCHEMA = {
  type: 'object',
  properties: {
    emails: { type: 'array', items: { type: 'string', format: 'email' } },
    subscriptionTypeId: { type: 'string', format: 'uuid' },
    startDate: { type: 'string', format: 'date', example: '2026-01-01' },
    paymentMethod: { type: 'string', example: 'bank_transfer' },
  },
  required: ['emails', 'subscriptionTypeId', 'startDate'],
};
