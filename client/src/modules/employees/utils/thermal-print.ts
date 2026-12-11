// US-3.8: print a compact slip on a 58mm thermal receipt printer via the
// browser print dialog (no driver code, no extra dependency). The printer must
// be installed in the OS (USB driver or Bluetooth pairing) with paper size 58mm.
//
// The slip renders in a hidden iframe so the app's own CSS and modals never
// leak into the receipt. 58mm paper prints 48mm wide, hence the 48mm body.
//
// Layout follows TMJ's paper Dispatch Slip: agency header, title, labelled
// fields on underlines, then a dispatcher's signature line.

export interface ThermalSlip {
  /** Centered header lines; the first prints bold as the agency name. */
  header: string[]
  title: string
  /** An empty value prints a blank underline to fill in by hand, as on paper. */
  rows: Array<[label: string, value: string]>
  /** Printed name over the signature line, and the caption under it. */
  signature: { name: string; label: string }
}

export const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

export function buildThermalSlipHtml(slip: ThermalSlip): string {
  const header = slip.header.map((line, i) => `<p class="${i ? 'h' : 'a'}">${escapeHtml(line)}</p>`).join('')
  const rows = slip.rows
    .map(([label, value]) => `<p class="l">${escapeHtml(label)}:</p><p class="v">${escapeHtml(value)}</p>`)
    .join('')
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(slip.title)}</title><style>
@page { size: 58mm auto; margin: 0 }
body { width: 48mm; margin: 0 auto; padding: 2mm 0 8mm; font: 11px/1.35 Arial, Helvetica, sans-serif; color: #000 }
p { margin: 0; overflow-wrap: anywhere }
.a { text-align: center; font-weight: bold; font-size: 12px }
.h { text-align: center; font-size: 9px }
h1 { margin: 3mm 0 2mm; font-size: 17px; font-weight: 900; text-align: center; letter-spacing: .5px }
.l { margin-top: 2.5mm; font-weight: bold; font-size: 10px }
.v { min-height: 1.35em; padding-left: 1mm; border-bottom: 1px solid #000 }
.s { margin-top: 12mm; text-align: center }
.s .n { min-height: 1.35em }
.s .c { border-top: 1px solid #000; padding-top: 1mm; font-weight: bold; font-size: 10px }
</style></head><body>${header}<h1>${escapeHtml(slip.title)}</h1>${rows}<div class="s"><p class="n">${escapeHtml(slip.signature.name)}</p><p class="c">${escapeHtml(slip.signature.label)}</p></div></body></html>`
}

export function printThermalSlip(slip: ThermalSlip): Promise<void> {
  return printHtml(buildThermalSlipHtml(slip))
}

/** Print a standalone HTML document from a hidden iframe. */
export function printHtml(html: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const frame = document.createElement('iframe')
    frame.setAttribute('aria-hidden', 'true')
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0'
    frame.onload = () => {
      const win = frame.contentWindow
      if (!win) return reject(new Error('Unable to open the print preview.'))
      win.onafterprint = () => frame.remove()
      win.print()
      resolve()
    }
    frame.srcdoc = html
    document.body.appendChild(frame)
    // ponytail: onafterprint is unreliable in some browsers; sweep the frame after a minute.
    window.setTimeout(() => frame.remove(), 60_000)
  })
}
