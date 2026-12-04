import type { ComplianceBadge, HrRequirementSummary } from '../types'

/**
 * Read per-employee compliance from the database view `employee_compliance`
 * (TMJ-060, decided 2026-12-04: compliance_status is computed in the database on
 * read — no stored column, no trigger). The view holds the only copy of the
 * rules; this file never recomputes them.
 *
 * `client` must be a caller-token Supabase client: the view is security_invoker,
 * so it returns exactly the employees the caller may already read.
 */
export interface EmployeeCompliance {
  requirements: HrRequirementSummary
  compliance: ComplianceBadge
}

const COLUMNS = 'employee_id, total, verified, submitted, missing, expired, expiring_soon, compliance_status'
// Keeps the `in (...)` URL well under proxy limits (uuids are 36 characters each).
const CHUNK = 100
// Same cap as the roster queries that call this without ids.
const ALL_ROWS_LAST_INDEX = 4999

function toCompliance(row: any): EmployeeCompliance {
  return {
    requirements: {
      total: row.total,
      verified: row.verified,
      submitted: row.submitted,
      missing: row.missing,
      expired: row.expired,
      expiring_soon: row.expiring_soon,
    },
    compliance: row.compliance_status as ComplianceBadge,
  }
}

/** Compliance for the given employees, or for every readable employee when `employeeIds` is omitted. */
export async function fetchEmployeeCompliance(
  client: any,
  employeeIds?: string[]
): Promise<Map<string, EmployeeCompliance>> {
  const queries =
    employeeIds === undefined
      ? [client.from('employee_compliance').select(COLUMNS).range(0, ALL_ROWS_LAST_INDEX)]
      : Array.from({ length: Math.ceil(employeeIds.length / CHUNK) }, (_, i) =>
          client.from('employee_compliance').select(COLUMNS).in('employee_id', employeeIds.slice(i * CHUNK, (i + 1) * CHUNK))
        )

  const results = await Promise.all(queries)
  const byEmployee = new Map<string, EmployeeCompliance>()
  for (const { data, error } of results) {
    // A failed read must never look like "Compliant": surface it.
    if (error) throw new Error(`Failed to load compliance: ${error.message}`)
    for (const row of data || []) byEmployee.set(row.employee_id, toCompliance(row))
  }
  return byEmployee
}

/** Lookup that refuses to invent a value for an employee the view did not return. */
export function complianceFor(byEmployee: Map<string, EmployeeCompliance>, employeeId: string): EmployeeCompliance {
  const found = byEmployee.get(employeeId)
  if (!found) throw new Error(`Compliance data missing for employee ${employeeId}`)
  return found
}
