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
  'audit:view',
  'catalog:approve',
  'catalog:manage',
  'contracts:extend',
  'contracts:view',
  'documents:generate',
  'notifications:self',
  'reports:view',
  'users:manage',
  'workers:archive',
  'workers:details',
  'workers:import',
  'workers:manage',
  'workers:self',
  'workers:view',
] as const

export type TmjPermission = (typeof TMJ_PERMISSIONS)[number]

export const ROLE_PERMISSIONS: Readonly<Record<TmjRole, readonly TmjPermission[]>> = {
  Applicant: ['applications:self', 'notifications:self'],
  Employee: ['account:self', 'notifications:self', 'workers:self'],
  'HR Staff': [
    'account:self',
    'analytics:view',
    'applications:review',
    'audit:view',
    'catalog:manage',
    'contracts:extend',
    'contracts:view',
    'documents:generate',
    'notifications:self',
    'workers:archive',
    'workers:details',
    'workers:import',
    'workers:manage',
    'workers:view',
  ],
  'HR Manager': [
    'account:self',
    'analytics:view',
    'audit:view',
    'catalog:approve',
    'contracts:extend',
    'contracts:view',
    'notifications:self',
    'reports:view',
    'users:manage',
    'workers:archive',
    'workers:manage',
    'workers:view',
  ],
  Owner: [
    'account:self',
    'analytics:view',
    'contracts:view',
    'notifications:self',
    'reports:view',
    'workers:view',
  ],
}

export function hasPermission(role: TmjRole, permission: TmjPermission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission)
}

export function isTmjRole(value: unknown): value is TmjRole {
  return typeof value === 'string' && TMJ_ROLES.includes(value as TmjRole)
}
