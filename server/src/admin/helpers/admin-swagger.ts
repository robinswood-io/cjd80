export const ADMIN_SWAGGER_SCHEMAS = {
  ideaStatus: {
    type: 'object',
    properties: {
      status: { type: 'string', enum: ['pending', 'approved', 'rejected', 'under_review', 'postponed', 'completed'], example: 'approved' },
    },
    required: ['status'],
  },
  updateIdea: {
    type: 'object',
    properties: {
      title: { type: 'string', example: 'Titre modifié' },
      description: { type: 'string', example: 'Description modifiée' },
      deadline: { type: 'string', format: 'date-time', example: '2026-06-30T23:59:59Z' },
    },
  },
  updateEvent: {
    type: 'object',
    properties: {
      title: { type: 'string' },
      description: { type: 'string' },
      date: { type: 'string', format: 'date-time' },
      location: { type: 'string' },
      maxParticipants: { type: 'number' },
    },
  },
  eventStatus: {
    type: 'object',
    properties: {
      status: { type: 'string', enum: ['draft', 'published', 'cancelled', 'postponed', 'completed'], example: 'published' },
    },
    required: ['status'],
  },
  createInscription: {
    type: 'object',
    properties: {
      eventId: { type: 'string', example: 'uuid-event-123' },
      name: { type: 'string', example: 'Jean Dupont' },
      email: { type: 'string', format: 'email', example: 'jean@example.com' },
      company: { type: 'string', example: 'Entreprise SAS' },
      phone: { type: 'string', example: '+33612345678' },
      comments: { type: 'string', example: 'Commentaires optionnels' },
    },
    required: ['eventId', 'name', 'email'],
  },
  bulkInscriptions: {
    type: 'object',
    properties: {
      eventId: { type: 'string', example: 'uuid-event-123' },
      inscriptions: {
        type: 'array',
        items: { type: 'object', properties: { name: { type: 'string' }, email: { type: 'string', format: 'email' } } },
      },
    },
    required: ['eventId', 'inscriptions'],
  },
  createVote: {
    type: 'object',
    properties: {
      ideaId: { type: 'string', example: 'uuid-idea-123' },
      voterName: { type: 'string', example: 'Jean Dupont' },
      voterEmail: { type: 'string', format: 'email', example: 'jean@example.com' },
    },
    required: ['ideaId', 'voterName', 'voterEmail'],
  },
  createAdmin: {
    type: 'object',
    properties: {
      email: { type: 'string', format: 'email', example: 'nouveau@admin.com' },
      firstName: { type: 'string', example: 'Nouveau' },
      lastName: { type: 'string', example: 'Admin' },
      role: { type: 'string', enum: ['super_admin', 'ideas_reader', 'ideas_manager', 'events_reader', 'events_manager'], example: 'ideas_reader' },
    },
    required: ['email', 'firstName', 'lastName', 'role'],
  },
  adminRole: {
    type: 'object',
    properties: {
      role: { type: 'string', enum: ['super_admin', 'ideas_reader', 'ideas_manager', 'events_reader', 'events_manager'], example: 'ideas_manager' },
    },
    required: ['role'],
  },
  adminStatus: {
    type: 'object',
    properties: { isActive: { type: 'boolean', example: false } },
    required: ['isActive'],
  },
  adminInfo: {
    type: 'object',
    properties: {
      firstName: { type: 'string', example: 'Nouveau Prénom' },
      lastName: { type: 'string', example: 'Nouveau Nom' },
    },
  },
  updateUnsubscription: {
    type: 'object',
    properties: {
      name: { type: 'string', example: 'Jean Dupont' },
      email: { type: 'string', format: 'email', example: 'jean@example.com' },
      comments: { type: 'string', example: 'Raison de l\'absence' },
    },
  },
  createDevRequest: {
    type: 'object',
    properties: {
      title: { type: 'string', example: 'Ajouter export CSV' },
      description: { type: 'string', example: 'Permettre l\'export des données en CSV' },
      type: { type: 'string', enum: ['bug', 'feature'], example: 'feature' },
      priority: { type: 'string', enum: ['low', 'medium', 'high', 'critical'], example: 'medium' },
    },
    required: ['title', 'description', 'type'],
  },
  updateDevRequest: {
    type: 'object',
    properties: {
      title: { type: 'string' },
      description: { type: 'string' },
      type: { type: 'string', enum: ['bug', 'feature'] },
      priority: { type: 'string', enum: ['low', 'medium', 'high', 'critical'] },
      adminComment: { type: 'string' },
    },
  },
  devRequestStatus: {
    type: 'object',
    properties: {
      status: { type: 'string', enum: ['pending', 'in_progress', 'done', 'cancelled'], example: 'in_progress' },
    },
    required: ['status'],
  },
  featureConfig: {
    type: 'object',
    properties: { enabled: { type: 'boolean', example: true } },
    required: ['enabled'],
  },
  emailConfig: {
    type: 'object',
    properties: {
      smtpHost: { type: 'string', example: 'smtp.example.com' },
      smtpPort: { type: 'number', example: 587 },
      smtpUser: { type: 'string', example: 'user@example.com' },
      smtpPassword: { type: 'string', example: 'password' },
      fromEmail: { type: 'string', example: '' },
      fromName: { type: 'string', example: '' },
    },
  },
  frontendError: {
    type: 'object',
    properties: {
      message: { type: 'string', example: 'Uncaught TypeError: Cannot read property of undefined' },
      stack: { type: 'string', example: 'at Component.render (app.js:123)' },
      componentStack: { type: 'string', example: 'in MyComponent' },
      url: { type: 'string', example: 'https://cjd80.rbw.ovh/admin' },
      userAgent: { type: 'string', example: 'Mozilla/5.0...' },
      timestamp: { type: 'string', format: 'date-time' },
    },
    required: ['message'],
  },
};
