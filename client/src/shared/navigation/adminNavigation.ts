/**
 * Shared sidebar navigation items for the HR Manager / Admin role.
 * Each entry is a [label, iconUrl] tuple consumed by sidebar components.
 *
 * Keep this in sync with the icon assets used in Dashboard.tsx.
 */

const dashboardIcon =
  'https://www.figma.com/api/mcp/asset/6c08ff89-fc9d-4c3c-bc45-0b39ff94bdd8.svg'
const fileIcon =
  'https://www.figma.com/api/mcp/asset/689f7175-0dc8-4c7f-8bed-2744c8e77ba6.svg'
const deploymentIcon =
  'https://www.figma.com/api/mcp/asset/10a1ce3d-6e66-4e3e-b2ba-4430428ad280.svg'
const accountsIcon =
  'https://www.figma.com/api/mcp/asset/cd2b7b85-913e-4988-a84c-4edcef18f148.svg'
const reportsIcon =
  'https://www.figma.com/api/mcp/asset/1a43bf49-7463-4d52-9b5d-0a1da533da39.svg'

/** [label, iconUrl] tuples for the HR Manager / Admin sidebar. */
export const ADMIN_NAVIGATION: [string, string][] = [
  ['Dashboard', dashboardIcon],
  ['Application Review', fileIcon],
  ['Deployment Records', deploymentIcon],
  ['Master Lists', accountsIcon],
  ['User Accounts', accountsIcon],
  ['Reports', reportsIcon],
]
