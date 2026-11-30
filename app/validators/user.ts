import vine from '@vinejs/vine'
import { USER_ROLES } from '#models/user'

/**
 * Shared rules for email and password.
 */
const email = () => vine.string().trim().email().maxLength(254)
const password = () => vine.string().minLength(8).maxLength(64)

/**
 * Validator to use when performing self-signup
 */
export const signupValidator = vine.create({
  fullName: vine.string().trim().minLength(2).maxLength(150).nullable(),
  email: email().unique({ table: 'users', column: 'email' }),
  role: vine.enum(USER_ROLES).optional(),
  password: password(),
  passwordConfirmation: password().sameAs('password'),
})

/**
 * Validator to use before validating user credentials
 * during login
 */
export const loginValidator = vine.create({
  email: email(),
  password: vine.string(),
})

/**
 * Validator for updating the authenticated user's profile
 */
export const updateProfileValidator = vine.create({
  fullName: vine.string().trim().minLength(2).maxLength(150),
  email: email().unique(async (db, value, field) => {
    const userId = field.meta.userId as number
    const existing = await db.from('users').where('email', value).whereNot('id', userId).first()
    return !existing
  }),
  phone: vine.string().trim().maxLength(40).nullable().optional(),
})

/**
 * Validator for changing the authenticated user's password
 */
export const updatePasswordValidator = vine.create({
  currentPassword: vine.string().minLength(1),
  password: password(),
  passwordConfirmation: password().sameAs('password'),
})
