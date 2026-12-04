import { createHash } from 'node:crypto'
import { degrees, PDFDocument, rgb, StandardFonts, type PDFFont, type PDFPage } from 'pdf-lib'
import type { ReportFacts } from './facts'
import { assetClassLabel, fmtChf, fmtPct } from './format'

/**
 * The monthly report as a PDF.
 *
 * Everything printed comes from the stored report: the facts computed by SQL
 * when it was generated and the narrative that passed the number check. The
 * PDF is not recomputed from today's data, so it shows what was approved.
 * The fingerprint (SHA-256 of facts and narrative) lets anyone check that a
 * printed copy matches the stored report.
 */
export interface PdfReport {
  clientCode: string
  clientName: string
  facts: ReportFacts
  narrative: string
  generator: string
  createdBy: string
  createdAt: Date
  status: 'DRAFT' | 'APPROVED' | 'REJECTED'
  reviewedBy: string | null
  reviewedAt: Date | null
}

export function reportFingerprint(facts: unknown, narrative: string): string {
  return createHash('sha256').update(JSON.stringify(facts)).update('\n').update(narrative).digest('hex')
}

// Standard PDF fonts cover Windows-1252 only; anything else is replaced.
function safe(text: string): string {
  return text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/ /g, ' ')
    .replace(/[^\x20-\x7E\xA0-\xFF\n]/g, '?')
}

const A4 = { width: 595.28, height: 841.89 }
const MARGIN = 56
const INK = rgb(0.13, 0.15, 0.18)
const MUTED = rgb(0.42, 0.45, 0.5)
const RULE = rgb(0.85, 0.87, 0.9)

const dateLabel = (d: Date) => d.toISOString().slice(0, 16).replace('T', ' ') + ' UTC'

export async function renderReportPdf(report: PdfReport): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  doc.setTitle(`Monthly report ${report.clientCode} ${report.facts.period}`)
  doc.setProducer('Portfolio Desk')
  doc.setCreator('Portfolio Desk')
  const regular = await doc.embedFont(StandardFonts.Helvetica)
  const bold = await doc.embedFont(StandardFonts.HelveticaBold)
  const fingerprint = reportFingerprint(report.facts, report.narrative)

  let page: PDFPage = doc.addPage([A4.width, A4.height])
  let y = A4.height - MARGIN
  const width = A4.width - 2 * MARGIN

  const newPage = () => {
    page = doc.addPage([A4.width, A4.height])
    y = A4.height - MARGIN
  }
  const ensure = (space: number) => {
    if (y - space < MARGIN + 40) newPage()
  }
  const text = (value: string, x: number, size: number, font: PDFFont = regular, color = INK) => {
    page.drawText(safe(value), { x, y, size, font, color })
  }
  const right = (value: string, xRight: number, size: number, font: PDFFont = regular, color = INK) => {
    const s = safe(value)
    page.drawText(s, { x: xRight - font.widthOfTextAtSize(s, size), y, size, font, color })
  }
  const wrap = (value: string, size: number, font: PDFFont, maxWidth: number): string[] => {
    const lines: string[] = []
    for (const paragraph of safe(value).split('\n')) {
      let line = ''
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        const next = line ? `${line} ${word}` : word
        if (font.widthOfTextAtSize(next, size) > maxWidth && line) {
          lines.push(line)
          line = word
        } else {
          line = next
        }
      }
      lines.push(line)
    }
    return lines
  }
  const heading = (value: string) => {
    ensure(40)
    y -= 22
    text(value, MARGIN, 11, bold)
    y -= 6
    page.drawLine({ start: { x: MARGIN, y }, end: { x: MARGIN + width, y }, thickness: 0.5, color: RULE })
    y -= 14
  }
  const row = (label: string, value: string, detail = '') => {
    ensure(16)
    text(label, MARGIN, 9.5)
    if (detail) right(detail, MARGIN + width - 90, 9.5, regular, MUTED)
    right(value, MARGIN + width, 9.5)
    y -= 14
  }

  const f = report.facts
  const pct = (v: number | null) => (v === null ? 'n/a' : fmtPct(v))

  // Title block
  text('Monthly portfolio report', MARGIN, 18, bold)
  y -= 20
  text(`${report.clientName} (${report.clientCode})  ·  as of ${f.period}  ·  reporting currency CHF`, MARGIN, 10, regular, MUTED)
  y -= 14
  const statusLine =
    report.status === 'APPROVED'
      ? `Approved by ${report.reviewedBy} on ${dateLabel(report.reviewedAt!)}`
      : report.status === 'REJECTED'
        ? 'Rejected in review - not for distribution'
        : 'Draft - awaiting second review, not for distribution'
  text(statusLine, MARGIN, 10, bold, report.status === 'APPROVED' ? INK : MUTED)

  heading('Key figures')
  row('Net asset value', fmtChf(f.navChf))
  if (f.previousNavChf !== null) row('Previous month-end', fmtChf(f.previousNavChf))
  row('Net external flow in the month', fmtChf(f.netFlowChf))
  row('Return, month (Modified Dietz)', pct(f.periodReturnPct))
  row('Return, year to date (chain-linked)', pct(f.ytdReturnPct))

  const allocation = (title: string, rows: { bucket: string; valueChf: number; weightPct: number }[], label = (b: string) => b) => {
    heading(title)
    for (const r of rows) row(label(r.bucket), fmtPct(r.weightPct), fmtChf(r.valueChf))
  }
  allocation('Allocation by asset class', f.allocation.assetClass, (b) => {
    const l = assetClassLabel(b)
    return l.charAt(0).toUpperCase() + l.slice(1)
  })
  allocation('Allocation by currency', f.allocation.currency)
  allocation('Allocation by custodian', f.allocation.custodian)

  heading('Largest positions')
  for (const p of f.topPositions) row(p.instrument, fmtPct(p.weightPct), fmtChf(p.valueChf))

  heading('Commentary')
  for (const line of wrap(report.narrative, 10, regular, width)) {
    ensure(15)
    if (line) text(line, MARGIN, 10)
    y -= 14
  }

  if (f.dataQuality.items.length) {
    heading('Open data-quality findings')
    for (const item of f.dataQuality.items) {
      const lines = wrap(`[${item.severity}] ${item.instrument}, ${item.custodian}: ${item.detail}`, 9, regular, width)
      for (const line of lines) {
        ensure(13)
        text(line, MARGIN, 9, regular, MUTED)
        y -= 12
      }
    }
  }

  // Footer and watermark on every page.
  const pages = doc.getPages()
  pages.forEach((p, i) => {
    const footer = safe(
      `Written by ${report.generator === 'template' ? 'standard template' : report.generator}, generated by ${report.createdBy} on ${dateLabel(report.createdAt)}. Figures computed in SQL and checked against the text.`,
    )
    p.drawLine({ start: { x: MARGIN, y: 46 }, end: { x: A4.width - MARGIN, y: 46 }, thickness: 0.5, color: RULE })
    p.drawText(footer, { x: MARGIN, y: 34, size: 7, font: regular, color: MUTED, maxWidth: width - 40 })
    p.drawText(`Fingerprint SHA-256 ${fingerprint}`, { x: MARGIN, y: 24, size: 6.5, font: regular, color: MUTED })
    const n = `${i + 1} / ${pages.length}`
    p.drawText(n, { x: A4.width - MARGIN - regular.widthOfTextAtSize(n, 7), y: 34, size: 7, font: regular, color: MUTED })
    if (report.status !== 'APPROVED') {
      p.drawText(report.status === 'REJECTED' ? 'REJECTED' : 'DRAFT', {
        x: 150,
        y: 300,
        size: 96,
        font: bold,
        color: rgb(0.85, 0.2, 0.2),
        opacity: 0.12,
        rotate: degrees(40),
      })
    }
  })

  return doc.save()
}
