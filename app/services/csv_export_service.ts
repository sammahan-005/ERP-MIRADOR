export default class CsvExportService {
  private static escapeCell(value: string | number | null | undefined, separator: string): string {
    if (value === null || value === undefined) return ''
    const str = String(value)
    if (str.includes(separator) || str.includes('"') || str.includes('\n') || str.includes('\r')) {
      return `"${str.replace(/"/g, '""')}"`
    }
    return str
  }

  /**
   * Génère un buffer CSV UTF-8 avec BOM pour une ouverture directe dans Excel.
   */
  static toCsv(
    headers: string[],
    rows: (string | number | null | undefined)[][],
    separator = ';'
  ): Buffer {
    const lines = [
      headers.map((h) => this.escapeCell(h, separator)).join(separator),
      ...rows.map((row) => row.map((cell) => this.escapeCell(cell, separator)).join(separator)),
    ]
    return Buffer.from('\uFEFF' + lines.join('\r\n'), 'utf-8')
  }
}

