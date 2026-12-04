/**
 * The PostgREST `.or()` filter for an employee search (name, employee no, department, position).
 *
 * PostgREST cannot put columns of embedded tables (`profiles.first_name`, `deployment.department`) inside an
 * `.or()` on `employees`: it fails with "failed to parse logic tree". So the matching profile and deployment rows
 * are looked up first, on their own tables where `.or()` works, and folded in as `profile_id.in.(...)` and
 * `id.in.(...)`. Each lookup is capped at MATCH_CAP ids to keep the request URL within header limits
 * (~200 UUIDs is about 7 KB). `safeSearch` must already have passed through `sanitizeOrFilterValue`.
 */
const MATCH_CAP = 200

export async function employeeSearchFilter(client: any, safeSearch: string): Promise<string> {
  const [profiles, deployments] = await Promise.all([
    client.from('profiles').select('id')
      .or(`first_name.ilike.%${safeSearch}%,middle_name.ilike.%${safeSearch}%,last_name.ilike.%${safeSearch}%`)
      .limit(MATCH_CAP),
    client.from('deployment').select('employee_id')
      .or(`department.ilike.%${safeSearch}%,position.ilike.%${safeSearch}%`)
      .limit(MATCH_CAP),
  ])
  if (profiles.error) throw new Error(profiles.error.message)
  if (deployments.error) throw new Error(deployments.error.message)

  const profileIds: string[] = (profiles.data ?? []).map((p: { id: string }) => p.id)
  const employeeIds: string[] = [...new Set<string>((deployments.data ?? []).map((d: { employee_id: string }) => d.employee_id))]

  return [
    `employee_no.ilike.%${safeSearch}%`,
    profileIds.length > 0 ? `profile_id.in.(${profileIds.join(',')})` : null,
    employeeIds.length > 0 ? `id.in.(${employeeIds.join(',')})` : null,
  ].filter(Boolean).join(',')
}
