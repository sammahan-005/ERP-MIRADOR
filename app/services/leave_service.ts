import type { DateTime } from 'luxon'
import LeaveRequest from '#models/leave_request'

export default class LeaveService {
  /**
   * Compte les jours ouvrés (lundi à vendredi) inclus entre start et end.
   */
  static countWorkingDays(start: DateTime, end: DateTime): number {
    let cursor = start.startOf('day')
    const last = end.startOf('day')
    let count = 0

    while (cursor <= last) {
      if (cursor.weekday >= 1 && cursor.weekday <= 5) {
        count += 1
      }
      cursor = cursor.plus({ days: 1 })
    }

    return count
  }

  /**
   * Vérifie si l'employé a déjà un congé en attente ou approuvé qui chevauche [start, end].
   */
  static async hasOverlap(userId: number, start: DateTime, end: DateTime): Promise<boolean> {
    const startIso = start.toISODate()!
    const endIso = end.toISODate()!

    const existing = await LeaveRequest.query()
      .where('user_id', userId)
      .whereIn('status', ['pending', 'approved'])
      .where('start_date', '<=', endIso)
      .where('end_date', '>=', startIso)
      .first()

    return Boolean(existing)
  }
}

