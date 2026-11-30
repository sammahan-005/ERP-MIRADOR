import vine from '@vinejs/vine'
import { USER_ROLES } from '#models/user'

export const createEmployeeValidator = vine.create({
  fullName: vine.string().trim().minLength(2).maxLength(150),
  email: vine.string().trim().email().maxLength(254).unique({ table: 'users', column: 'email' }),
  password: vine.string().minLength(8).maxLength(64),
  role: vine.enum(USER_ROLES),
  department: vine.string().trim().maxLength(100).nullable().optional(),
  jobTitle: vine.string().trim().maxLength(100).nullable().optional(),
  phone: vine.string().trim().maxLength(40).nullable().optional(),
  baseSalary: vine.number().min(0).withoutDecimals(),
  hiredAt: vine.string().trim().nullable().optional(),
  isActive: vine.boolean().optional(),
})

export const updateEmployeeValidator = vine.create({
  fullName: vine.string().trim().minLength(2).maxLength(150),
  email: vine
    .string()
    .trim()
    .email()
    .maxLength(254)
    .unique(async (db, value, field) => {
      const userId = field.meta.userId as number
      const existing = await db.from('users').where('email', value).whereNot('id', userId).first()
      return !existing
    }),
  password: vine.string().minLength(8).maxLength(64).nullable().optional(),
  role: vine.enum(USER_ROLES),
  department: vine.string().trim().maxLength(100).nullable().optional(),
  jobTitle: vine.string().trim().maxLength(100).nullable().optional(),
  phone: vine.string().trim().maxLength(40).nullable().optional(),
  baseSalary: vine.number().min(0).withoutDecimals(),
  hiredAt: vine.string().trim().nullable().optional(),
  isActive: vine.boolean().optional(),
})
