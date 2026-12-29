import { useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { useClientMaster } from '@/modules/employees/hooks/useHrRecords'
import type { ClientMasterRow, FactoryDeletionAction } from '@/modules/employees/api/hr.api'
import AlertBanner from '@/shared/components/AlertBanner'
import AppSidebar from '@/shared/components/AppSidebar'
import FactoryDeletionModal, { FactoryDeletionButton } from './FactoryDeletionModal'

const dateFormatter = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const ACTION_BUTTON = 'h-10 rounded-lg border border-[#e2e8f0] bg-white px-3 enabled:hover:bg-[#f8f8f8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b83700]'

interface FactoriesProps {
  user: User
  onLogout: () => void
  onNavigate: (page: string) => void
}

/** HR Manager: review HR Staff's factory deletion requests, or delete a factory directly. Adding and editing stay with HR Staff. */
export default function Factories({ user, onLogout, onNavigate }: FactoriesProps) {
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState<string | null>(null)
  const [target, setTarget] = useState<{ factory: ClientMasterRow; action: FactoryDeletionAction } | null>(null)
  const { data, isLoading, isError, error, refetch } = useClientMaster()

  const factories = data?.data ?? []
  const term = search.trim().toLowerCase()
  // The whole list is loaded (the sidebar badge shares it), so search and order it here. The sort is stable: names stay A to Z.
  const rows = factories
    .filter((row) => row.company_name.toLowerCase().includes(term))
    .sort((a, b) => Number(Boolean(b.deletion_requested_at)) - Number(Boolean(a.deletion_requested_at)))

  return (
    <div className="flex min-h-screen bg-[#f5f5f5] font-sans text-[#0d0d0d] max-lg:flex-col">
      <AppSidebar role="HR Manager" activePage="Factories" user={user} onLogout={onLogout} onNavigate={onNavigate} />

      <main className="min-w-0 flex-1 px-5 pb-12 pt-8 sm:px-8 lg:px-10">
        <div className="mx-auto max-w-[1120px]">
          <h1 className="text-[26px] font-medium">Factories</h1>
          <p className="mt-1 text-sm text-[#525252]">Review deletion requests and delete client factories</p>

          <div className="mt-4" aria-live="polite">
            {notice && <AlertBanner variant="success" message={notice} onDismiss={() => setNotice(null)} />}
          </div>

          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Search factories"
            placeholder="Search by factory name"
            className="mb-4 h-10 w-full rounded-lg border border-[#e2e8f0] bg-white px-3 text-[13px] outline-none placeholder:text-[#525252] focus:border-[#f54a00] focus:ring-2 focus:ring-[#f54a00]/20 sm:w-[280px]"
          />

          <section className="overflow-hidden rounded-xl border border-[#e2e8f0] bg-white shadow-[0_2px_12px_rgba(0,0,0,0.06)]">
            {isLoading ? (
              <p role="status" className="px-5 py-12 text-center text-sm text-[#525252]">Loading factories…</p>
            ) : isError ? (
              <div role="alert" className="px-5 py-12 text-center text-sm text-[#525252]">
                <p>Factories could not be loaded. {error?.message}</p>
                <button type="button" onClick={() => refetch()} className={`mt-3 font-medium text-[#b83800] ${ACTION_BUTTON}`}>Try again</button>
              </div>
            ) : rows.length === 0 ? (
              <p role="status" className="px-5 py-12 text-center text-sm text-[#525252]">
                {factories.length === 0 ? 'No client factories yet.' : 'No factories match your search.'}
              </p>
            ) : (
              <div className="relative overflow-x-auto">
                {/* Below xl the manager, address and worker columns fold into the factory cell, so phones need no sideways scrolling. */}
                <table className="w-full border-collapse text-left text-[13px] [&_td]:px-3 [&_td]:py-3 [&_th]:px-3 [&_th]:py-3 sm:[&_td]:px-5 sm:[&_th]:px-5">
                  <caption className="sr-only">Client factories, deletion requests first</caption>
                  <thead className="bg-[#f9f9f9] text-[11px] uppercase tracking-wide text-[#525252] [&_th]:font-medium">
                    <tr>
                      <th scope="col">Factory</th>
                      <th scope="col" className="max-xl:hidden">Manager</th>
                      <th scope="col" className="max-xl:hidden">Address</th>
                      <th scope="col" className="max-xl:hidden">Active workers</th>
                      <th scope="col" className="max-xl:hidden">Total workers</th>
                      <th scope="col">Status</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row) => (
                      <tr key={row.id} className="border-t border-[#e2e8f0] align-top">
                        <th scope="row" className="font-normal [overflow-wrap:anywhere]">
                          <strong className="text-sm font-medium">{row.company_name}</strong>
                          <span className="mt-1 block text-xs text-[#525252] xl:hidden">
                            {[row.manager_name, row.address].filter(Boolean).map((line) => <span key={line} className="block">{line}</span>)}
                            <span className="block">{row.active_workers} active of {row.total_workers} worker(s)</span>
                          </span>
                        </th>
                        <td className="text-[#525252] [overflow-wrap:anywhere] max-xl:hidden">{row.manager_name || '—'}</td>
                        <td className="text-[#525252] [overflow-wrap:anywhere] max-xl:hidden">{row.address || '—'}</td>
                        <td className="max-xl:hidden">{row.active_workers}</td>
                        <td className="text-[#525252] max-xl:hidden">{row.total_workers}</td>
                        <td className="[overflow-wrap:anywhere]">
                          {row.deletion_requested_at ? (
                            <>
                              <span className="inline-block rounded-[14px] bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800">Pending deletion</span>
                              <span className="mt-1 block text-xs text-[#525252]">
                                {row.deletion_requested_by_name || 'HR Staff'}, {dateFormatter.format(new Date(row.deletion_requested_at))}
                              </span>
                              <span className="mt-1 block text-xs">{row.deletion_reason}</span>
                            </>
                          ) : (
                            <span className="inline-block rounded-[14px] bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700">Active</span>
                          )}
                        </td>
                        <td>
                          <div className="flex gap-2 max-sm:flex-col">
                            {row.deletion_requested_at ? (
                              <>
                                <FactoryDeletionButton factory={row} action="approve" onSelect={setTarget} className={`text-[#b91c1c] ${ACTION_BUTTON}`} />
                                <FactoryDeletionButton factory={row} action="reject" onSelect={setTarget} className={ACTION_BUTTON} />
                              </>
                            ) : (
                              <FactoryDeletionButton factory={row} action="delete" onSelect={setTarget} className={`text-[#b91c1c] ${ACTION_BUTTON}`} />
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </main>

      {target && (
        <FactoryDeletionModal
          {...target}
          onClose={() => setTarget(null)}
          onDone={(message) => { setTarget(null); setNotice(message) }}
        />
      )}
    </div>
  )
}
