import { CompanySettingSchema } from '#database/schema'

export default class CompanySetting extends CompanySettingSchema {
  /**
   * Returns the single company settings record, creating a default one if none exists.
   */
  static async getSingleton(): Promise<CompanySetting> {
    const existing = await this.first()
    if (existing) {
      return existing
    }

    return this.create({
      name: 'Mon Entreprise',
      currency: 'XAF',
      defaultVatRate: 18,
    })
  }
}
