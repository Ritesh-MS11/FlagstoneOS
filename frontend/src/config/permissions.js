export const ROLE_PERMISSIONS = {
  PROJECT_DIRECTOR: [
    'view:executive',
    'export:cmrs',
    'approve:handover',
    'manage:mom',
    'sign:tc',
    'view:ptw',
    'view:snags',
    'view:audit',
    'import:data',
    'manage:automation',
  ],
  SAFETY_OFFICER: [
    'view:executive',
    'view:handover',
    'flag:safety_mom',
    'manage:ptw',
    'control:energization',
    'raise:snag',
    'view:safety_audit',
  ],
  ENGINEER: [
    'view:executive',
    'manage:handover',
    'manage:mom',
    'sign:tc',
    'request:ptw',
    'close:snag',
    'print:qr',
    'import:data',
  ],
  CONTRACTOR_MEP: [
    'request:handover',
    'update:assigned_mom',
    'upload:tc_evidence',
    'request:ptw',
    'upload:snag_proof',
  ],
};

export const can = (user, permission) =>
  Boolean(user && ROLE_PERMISSIONS[user.role]?.includes(permission));
