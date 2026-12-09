// US-3.8: print a compact slip on a 58mm thermal receipt printer via the
// browser print dialog (no driver code, no extra dependency). The printer must
// be installed in the OS (USB driver or Bluetooth pairing) with paper size 58mm.
//
// The slip renders in a hidden iframe so the app's own CSS and modals never
// leak into the receipt. 58mm paper prints 48mm wide, hence the 48mm body.

export interface ThermalSlip {
  title: string
  rows: Array<[label: string, value: string]>
  footer: string[]
}

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export function buildThermalSlipHtml(slip: ThermalSlip): string {
  const rows = slip.rows
    .map(([label, value]) => `<p class="l">${escapeHtml(label)}</p><p class="v">${escapeHtml(value)}</p>`)
    .join('')
  const footer = slip.footer.map((line) => `<p class="c">${escapeHtml(line)}</p>`).join('')
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(slip.title)}</title><style>
@page { size: 58mm auto; margin: 0 }
body { width: 48mm; margin: 0 auto; padding: 2mm 0 6mm; font: 12px/1.3 monospace; color: #000 }
p { margin: 0; overflow-wrap: anywhere }
h1 { margin: 0 0 2mm; font-size: 14px; text-align: center }
.l { margin-top: 2mm; font-size: 10px }
.v { font-weight: bold }
.c { margin-top: 2mm; text-align: center; font-size: 10px }
hr { border: 0; border-top: 1px dashed #000; margin: 2mm 0 }
</style></head><body><h1>${escapeHtml(slip.title)}</h1><hr>${rows}<hr>${footer}</body></html>`
}

export function printThermalSlip(slip: ThermalSlip): Promise<void> {
  return new Promise((resolve, reject) => {
    const frame = document.createElement('iframe')
    frame.setAttribute('aria-hidden', 'true')
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'
    frame.onload = () => {
      const win = frame.contentWindow
      if (!win) return reject(new Error('Unable to open the print preview.'))
      win.onafterprint = () => frame.remove()
      win.focus()
      win.print()
      resolve()
    }
    frame.srcdoc = buildThermalSlipHtml(slip)
    document.body.appendChild(frame)
    // ponytail: onafterprint is unreliable in some browsers; sweep the frame after a minute.
    window.setTimeout(() => frame.remove(), 60_000)
  })
}
