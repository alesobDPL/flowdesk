import type {
  AccessLevel,
  DemoIdentity,
  Locale,
  RequestStatus,
} from '@flowdesk/shared';

export type SampleRequest = {
  code: string;
  softwareName: string;
  accessLevel: AccessLevel;
  justification: string;
  status: RequestStatus;
  daysAgo: number;
  // Relative to the day the space is created; negative values are in the past.
  neededInDays: number | null;
  decisionComment: string | null;
  completionNote: string | null;
  // A question from the approver and its answer, before the decision.
  infoRound: { question: string; answer: string } | null;
};

export function seedContent(locale: Locale): {
  users: Record<DemoIdentity, { displayName: string; jobTitle: string }>;
  samples: SampleRequest[];
} {
  const en = locale === 'en';
  return {
    users: {
      employee: {
        displayName: 'Laura Méndez',
        jobTitle: 'Marketing',
      },
      approver: {
        displayName: 'Diego Rojas',
        jobTitle: en ? 'Head of IT' : 'Jefe de TI',
      },
      it_agent: {
        displayName: 'Ana Torres',
        jobTitle: en ? 'IT Support' : 'Soporte TI',
      },
    },
    samples: [
      {
        code: 'FD-0001',
        softwareName: 'Salesforce',
        accessLevel: 'read',
        justification: en
          ? 'I need to consult customer records to prepare the campaign report.'
          : 'Necesito consultar los registros de clientes para preparar el informe de campaña.',
        status: 'completed',
        daysAgo: 10,
        neededInDays: -7,
        decisionComment: en
          ? 'Read access approved for campaign reporting.'
          : 'Acceso de lectura aprobado para los informes de campaña.',
        completionNote: en
          ? 'Access granted and verified with the employee.'
          : 'Acceso concedido y verificado con el empleado.',
        infoRound: null,
      },
      {
        code: 'FD-0002',
        softwareName: 'Adobe Acrobat Pro',
        accessLevel: 'edit',
        justification: en
          ? 'I need to edit PDF documents for the internal campaign guide.'
          : 'Necesito editar documentos PDF para la guía interna de la campaña.',
        status: 'rejected',
        daysAgo: 8,
        neededInDays: null,
        decisionComment: en
          ? 'Please use the existing document editor; an additional license is not required.'
          : 'Utiliza el editor de documentos disponible; no se requiere una licencia adicional.',
        completionNote: null,
        infoRound: null,
      },
      {
        code: 'FD-0003',
        softwareName: 'Jira',
        accessLevel: 'edit',
        justification: en
          ? 'I need to track the tasks and dependencies of the next campaign.'
          : 'Necesito seguir las tareas y dependencias de la próxima campaña.',
        status: 'in_progress',
        daysAgo: 6,
        neededInDays: -1,
        decisionComment: en
          ? 'Approved for the campaign planning project.'
          : 'Aprobado para el proyecto de planificación de campañas.',
        completionNote: null,
        infoRound: {
          question: en
            ? 'Which Jira project do you need access to?'
            : '¿A qué proyecto de Jira necesitas acceso?',
          answer: en
            ? "The Campaigns project, to track my team's tasks."
            : 'Al proyecto Campañas, para seguir las tareas de mi equipo.',
        },
      },
      {
        code: 'FD-0004',
        softwareName: 'Tableau',
        accessLevel: 'read',
        justification: en
          ? 'I need to review the campaign performance dashboards each week.'
          : 'Necesito revisar cada semana los paneles de rendimiento de las campañas.',
        status: 'approved',
        daysAgo: 4,
        neededInDays: 0,
        decisionComment: en
          ? 'Approved to consult the marketing dashboards.'
          : 'Aprobado para consultar los paneles de marketing.',
        completionNote: null,
        infoRound: null,
      },
      {
        code: 'FD-0005',
        softwareName: 'Notion',
        accessLevel: 'edit',
        justification: en
          ? 'I need to maintain the shared campaign planning documentation.'
          : 'Necesito mantener la documentación compartida de planificación de campañas.',
        status: 'pending_approval',
        daysAgo: 2,
        neededInDays: 5,
        decisionComment: null,
        completionNote: null,
        infoRound: null,
      },
    ],
  };
}
