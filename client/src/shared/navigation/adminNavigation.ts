/**
 * Shared sidebar navigation items for the HR Manager / Admin role.
 * Each entry is a [label, iconUrl] tuple consumed by sidebar components.
 *
 * Keep this in sync with the icon assets used in Dashboard.tsx.
 */

const dashboardIcon = '/images/archived-workers-4041/dashboard.svg'
const deploymentIcon = '/images/archived-workers-4041/deployment.svg'
const accountsIcon = '/images/archived-workers-4041/accounts.svg'
const reportsIcon = '/images/archived-workers-4041/reports.svg'

/** [label, iconUrl] tuples for the HR Manager / Admin sidebar. */
export const ADMIN_NAVIGATION: [string, string][] = [
  ['Dashboard', dashboardIcon],
  ['Deployment Records', deploymentIcon],
  ['User Accounts', accountsIcon],
  ['Reports', reportsIcon],
]
