import { useEffect, useState } from 'react'
import Modal from '@/shared/components/Modal'
import { useSaveCatalogEntry } from '@/modules/employees/hooks/useHrRecords'

type Kind = 'company' | 'position'

const FIELDS: Record<Kind, { key: string; label: string; required?: boolean; multiline?: boolean; max: number }[]> = {
  company: [
    { key: 'company_name', label: 'Company name', required: true, max: 255 },
    { key: 'manager_name', label: 'Manager', max: 255 },
    { key: 'address', label: 'Address', multiline: true, max: 1000 },
    { key: 'contact_person', label: 'Contact person', max: 255 },
    { key: 'contact_number', label: 'Contact number', max: 50 },
  ],
  position: [
    { key: 'name', label: 'Position name', required: true, max: 255 },
    { key: 'description', label: 'Description', multiline: true, max: 1000 },
  ],
}

interface CatalogEntryModalProps {
  /** null = closed; `id` present = edit, absent = create. */
  entry: { kind: Kind; id?: string; values: Record<string, string | null> } | null
  onClose: () => void
  onSaved: (message: string) => void
}

/** Add / edit a client factory or position (HR Staff catalogue). */
export default function CatalogEntryModal({ entry, onClose, onSaved }: CatalogEntryModalProps) {
  const [values, setValues] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const save = useSaveCatalogEntry()

  useEffect(() => {
    if (!entry) return
    setValues(Object.fromEntries(FIELDS[entry.kind].map(({ key }) => [key, entry.values[key] ?? ''])))
    setError(null)
  }, [entry])

  if (!entry) return <Modal open={false} onClose={onClose}>{null}</Modal>
  const noun = entry.kind === 'company' ? 'client factory' : 'position'
  const fields = FIELDS[entry.kind]

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    const missing = fields.find((field) => field.required && !values[field.key]?.trim())
    if (missing) return setError(`${missing.label} is required.`)
    save.mutate(
      { kind: entry.kind, id: entry.id, values } as Parameters<typeof save.mutate>[0],
      {
        onSuccess: () => onSaved(`${values[fields[0].key].trim()} was ${entry.id ? 'updated' : 'added'}.`),
        onError: (err) => setError(err.message),
      },
    )
  }

  return (
    <Modal
      open
      onClose={() => { if (!save.isPending) onClose() }}
      title={`${entry.id ? 'Edit' : 'Add'} ${noun}`}
      className="max-w-[480px]"
    >
      <form onSubmit={submit} className="flex flex-col gap-3" noValidate>
        {fields.map((field) => (
          <label key={field.key} className="flex flex-col gap-1.5 text-[13px] font-medium">
            {field.label}{field.required ? ' *' : ''}
            {field.multiline ? (
              <textarea
                value={values[field.key] ?? ''}
                maxLength={field.max}
                rows={3}
                onChange={(event) => { setValues((v) => ({ ...v, [field.key]: event.target.value })); setError(null) }}
                className="resize-none rounded-lg border border-[#e2e8f0] px-3 py-2 text-[13px] font-normal outline-none focus:border-[#f54a00] focus:ring-2 focus:ring-[#f54a00]/20"
              />
            ) : (
              <input
                value={values[field.key] ?? ''}
                maxLength={field.max}
                required={field.required}
                onChange={(event) => { setValues((v) => ({ ...v, [field.key]: event.target.value })); setError(null) }}
                className="h-10 rounded-lg border border-[#e2e8f0] px-3 text-[13px] font-normal outline-none focus:border-[#f54a00] focus:ring-2 focus:ring-[#f54a00]/20"
              />
            )}
          </label>
        ))}
        {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-[#b91c1c]">{error}</p>}
        <div className="mt-1 flex gap-3">
          <button type="button" onClick={onClose} disabled={save.isPending} className="h-11 flex-1 rounded-[10px] border border-[#e2e8f0] text-sm font-medium hover:bg-[#f8f8f8]">Cancel</button>
          <button type="submit" disabled={save.isPending} className="h-11 flex-1 rounded-[10px] bg-[#f54a00] text-sm font-medium text-white hover:bg-[#d43f00] disabled:opacity-60">
            {save.isPending ? 'Saving…' : entry.id ? 'Save changes' : `Add ${noun}`}
          </button>
        </div>
      </form>
    </Modal>
  )
}
