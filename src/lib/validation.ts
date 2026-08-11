import { z } from 'zod';

/**
 * Flexible Phone Number Regex
 * Accepts digits, spaces, hyphens, parentheses, and optional leading '+'
 * Length of clean digits between 6 and 20 digits.
 */
export const PHONE_REGEX = /^\+?[0-9\s\-()]{6,20}$/;

/**
 * Flexible Name Validation:
 * Supports Arabic, Kurdish, English, unicode letters, spaces, hyphens, dots.
 * Requires at least 2 characters.
 */
export const NAME_REGEX = /^[\p{L}\p{M}\s.'\-]{2,100}$/u;

/**
 * Flexible Email Validation:
 * Case-insensitive, trims whitespace, standard email structure.
 */
export const EMAIL_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

/**
 * Zod Schema for User Registration / Sign-Up
 */
export const signUpSchema = z.object({
  fullName: z
    .string()
    .min(2, {
      message: 'يرجى إدخال الاسم الكامل (حرفين على الأقل) / Full name must be at least 2 characters',
    })
    .transform((val) => val.trim())
    .refine((val) => NAME_REGEX.test(val), {
      message: 'يرجى إدخال اسم صحيح باللغة العربية أو الإنجليزية / Name must contain valid characters',
    }),
  email: z
    .string()
    .min(1, { message: 'البريد الإلكتروني مطلوب / Email is required' })
    .transform((val) => val.trim().toLowerCase())
    .refine((val) => EMAIL_REGEX.test(val), {
      message: 'يرجى إدخال بريد إلكتروني صحيح / Please enter a valid email address',
    }),
  phoneNumber: z
    .string()
    .transform((val) => val.trim())
    .refine((val) => val.length === 0 || PHONE_REGEX.test(val), {
      message: 'يرجى إدخال رقم هاتف صحيح / Please enter a valid phone number',
    }),
  password: z
    .string()
    .min(6, {
      message: 'كلمة المرور يجب أن لا تقل عن 6 خانات / Password must be at least 6 characters',
    }),
  confirmPassword: z.string().min(1, {
    message: 'يرجى تأكيد كلمة المرور / Please confirm your password',
  }),
  countryCode: z.string().min(1, {
    message: 'يرجى اختيار الدولة / Please select a country',
  }),
  selectedGovernorate: z.string().optional(),
  agreedToLockup: z.boolean().refine((val) => val === true, {
    message: 'يجب الموافقة على سياسة حجز رأس المال / You must agree to the 5-month lockup policy',
  }),
}).refine((data) => data.password === data.confirmPassword, {
  message: 'كلمات المرور غير متطابقة / Passwords do not match',
  path: ['confirmPassword'],
});

/**
 * Zod Schema for User Login
 */
export const loginSchema = z.object({
  email: z
    .string()
    .min(1, { message: 'يرجى إدخال البريد الإلكتروني / Email is required' })
    .transform((val) => val.trim().toLowerCase())
    .refine((val) => EMAIL_REGEX.test(val) || val.includes('admin') || !val.includes('@'), {
      message: 'يرجى إدخال بريد إلكتروني أو اسم مستخدم صحيح / Please enter a valid email or username',
    }),
  password: z.string().min(1, {
    message: 'يرجى إدخال كلمة المرور / Password is required',
  }),
});

export type SignUpFormData = z.infer<typeof signUpSchema>;
export type LoginFormData = z.infer<typeof loginSchema>;

/**
 * Sanitize and format phone number for storage
 */
export function formatPhoneNumber(dialCode: string, rawPhone: string): string {
  const cleanPhone = rawPhone.trim().replace(/[^\d+]/g, '');
  if (!cleanPhone) return `${dialCode.trim()} 00000000`;
  
  // If user already included dial code with +, don't duplicate
  if (cleanPhone.startsWith('+')) {
    return cleanPhone;
  }
  
  // Remove leading zeros if present after dialcode
  const sanitizedLocal = cleanPhone.replace(/^0+/, '');
  return `${dialCode.trim()} ${sanitizedLocal}`;
}
