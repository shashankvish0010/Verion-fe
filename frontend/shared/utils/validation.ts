// Email validation
export const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i
  return emailRegex.test(email)
}

// Password validation
export const isStrongPassword = (password: string): boolean => {
  // At least 8 characters, 1 uppercase, 1 lowercase, 1 number
  const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)[a-zA-Z\d@$!%*?&]{8,}$/
  return passwordRegex.test(password)
}

// Phone number validation
export const isValidPhone = (phone: string): boolean => {
  const phoneRegex = /^[\+]?[1-9][\d]{0,15}$/
  return phoneRegex.test(phone)
}

// Name validation
export const isValidName = (name: string): boolean => {
  return name.length >= 2 && name.length <= 50 && /^[a-zA-Z\s'-]+$/.test(name)
}

// URL validation
export const isValidUrl = (url: string): boolean => {
  try {
    new URL(url)
    return true
  } catch {
    return false
  }
}

// Date validation
export const isValidDate = (date: string): boolean => {
  const dateObj = new Date(date)
  return dateObj instanceof Date && !isNaN(dateObj.getTime())
}

// Number validation
export const isValidNumber = (value: any): boolean => {
  return !isNaN(parseFloat(value)) && isFinite(value)
}

// Required field validation
export const isRequired = (value: any): boolean => {
  if (typeof value === 'string') {
    return value.trim().length > 0
  }
  if (Array.isArray(value)) {
    return value.length > 0
  }
  return value !== null && value !== undefined
}

// Min length validation
export const hasMinLength = (value: string, minLength: number): boolean => {
  return value.length >= minLength
}

// Max length validation
export const hasMaxLength = (value: string, maxLength: number): boolean => {
  return value.length <= maxLength
}

// Pattern validation
export const matchesPattern = (value: string, pattern: RegExp): boolean => {
  return pattern.test(value)
}

// Custom validation function
export const validateField = (
  value: any,
  rules: {
    required?: boolean
    minLength?: number
    maxLength?: number
    pattern?: RegExp
    custom?: (value: any) => boolean | string
  }
): string | null => {
  // Required validation
  if (rules.required && !isRequired(value)) {
    return 'This field is required'
  }

  // Skip other validations if value is empty and not required
  if (!isRequired(value)) {
    return null
  }

  // Min length validation
  if (rules.minLength && typeof value === 'string' && !hasMinLength(value, rules.minLength)) {
    return `Minimum length is ${rules.minLength} characters`
  }

  // Max length validation
  if (rules.maxLength && typeof value === 'string' && !hasMaxLength(value, rules.maxLength)) {
    return `Maximum length is ${rules.maxLength} characters`
  }

  // Pattern validation
  if (rules.pattern && typeof value === 'string' && !matchesPattern(value, rules.pattern)) {
    return 'Invalid format'
  }

  // Custom validation
  if (rules.custom) {
    const result = rules.custom(value)
    if (typeof result === 'string') {
      return result
    }
    if (!result) {
      return 'Invalid value'
    }
  }

  return null
}

// Form validation helper
export const validateForm = (data: Record<string, any>, rules: Record<string, any>): Record<string, string> => {
  const errors: Record<string, string> = {}

  Object.keys(rules).forEach(field => {
    const value = data[field]
    const fieldRules = rules[field]
    const error = validateField(value, fieldRules)
    
    if (error) {
      errors[field] = error
    }
  })

  return errors
} 