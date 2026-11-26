export const TMJ_ROLES = [
  'Applicant',
  'Employee',
  'HR Staff',
  'HR Manager',
  'Owner',
] as const

export type TmjRole = (typeof TMJ_ROLES)[number]

export const TMJ_PERMISSIONS = [
  'account:self',
  'analytics:view',
  'applications:self',
  'applications:review',
  'catalog:manage',
  'contracts:extend',
  'contracts:view',
  'documents:generate',
  'notifications:self',
  'reports:view',
  'users:manage',
  'workers:archive',
  'workers:manage',
  'workers:self',
] as const

export type TmjPermission = (typeof TMJ_PERMISSIONS)[number]

export const ROLE_PERMISSIONS: Readonly<Record<TmjRole, readonly TmjPermission[]>> = {
  Applicant: ['applications:self'],
  Employee: ['account:self', 'notifications:self', 'workers:self'],
  'HR Staff': [
    'account:self',
    'analytics:view',
    'applications:review',
    'catalog:manage',
    'contracts:extend',
    'contracts:view',
    'documents:generate',
    'notifications:self',
    'workers:archive',
    'workers:manage',
  ],
  'HR Manager': [
    'account:self',
    'analytics:view',
    'contracts:extend',
    'contracts:view',
    'notifications:self',
    'reports:view',
    'users:manage',
    'workers:archive',
    'workers:manage',
  ],
  Owner: [
    'account:self',
    'analytics:view',
    'contracts:view',
    'notifications:self',
    'reports:view',
  ],
}

export function hasPermission(role: TmjRole, permission: TmjPermission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission)
}

export function isTmjRole(value: unknown): value is TmjRole {
  return typeof value === 'string' && TMJ_ROLES.includes(value as TmjRole)
}
