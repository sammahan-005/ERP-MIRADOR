import { execFile } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { promisify } from 'node:util'

const execFileAsync = promisify(execFile)

export default class PdfService {
  /**
   * Convertit un document HTML complet en PDF via Chromium headless.
   */
  static async htmlToPdf(html: string): Promise<Buffer> {
    const dir = await mkdtemp(join(tmpdir(), 'mirador-pdf-'))
    const htmlPath = join(dir, 'document.html')
    const pdfPath = join(dir, 'document.pdf')

    try {
      await writeFile(htmlPath, html, 'utf-8')

      const chromiumBin = process.env.CHROMIUM_PATH || '/usr/bin/chromium'
      await execFileAsync(chromiumBin, [
        '--headless',
        '--disable-gpu',
        '--no-sandbox',
        '--disable-dev-shm-usage',
        `--print-to-pdf=${pdfPath}`,
        '--no-pdf-header-footer',
        pathToFileURL(htmlPath).href,
      ])

      return await readFile(pdfPath)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  }
}

