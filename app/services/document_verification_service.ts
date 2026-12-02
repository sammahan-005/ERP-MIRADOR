import { createHmac, timingSafeEqual } from 'node:crypto'
import QRCode from 'qrcode'
import env from '#start/env'
import type SalesDocument from '#models/sales_document'

export default class DocumentVerificationService {
  private static getSecret(): string {
    return env.get('APP_KEY').release()
  }

  /**
   * Calcule une signature HMAC-SHA256 tronquée (24 caractères hex) sur les champs immuables du document.
   */
  static signSalesDocument(doc: SalesDocument): string {
    const issueIso = doc.issueDate?.toISODate() ?? ''
    const payload = `${doc.number}|${doc.docType}|${issueIso}|${doc.totalTtc}|${doc.partyId}`
    return createHmac('sha256', this.getSecret()).update(payload).digest('hex').slice(0, 24)
  }

  /**
   * Vérifie la signature en temps constant pour éviter les attaques temporelles.
   */
  static verifySalesDocument(doc: SalesDocument, sig: string | null | undefined): boolean {
    if (!sig || typeof sig !== 'string') return false
    const expected = this.signSalesDocument(doc)
    const a = Buffer.from(expected, 'utf8')
    const b = Buffer.from(sig.trim(), 'utf8')
    if (a.length !== b.length) return false
    return timingSafeEqual(a, b)
  }

  static buildVerificationUrl(doc: SalesDocument): string {
    const baseUrl = env.get('APP_URL').replace(/\/$/, '')
    const sig = this.signSalesDocument(doc)
    return `${baseUrl}/verify/${encodeURIComponent(doc.number)}?sig=${sig}`
  }

  static async generateQrSvg(url: string): Promise<string> {
    return QRCode.toString(url, {
      type: 'svg',
      margin: 1,
      width: 108,
      errorCorrectionLevel: 'M',
    })
  }
}

