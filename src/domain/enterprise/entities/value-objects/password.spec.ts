import { InvalidPasswordError } from '@/domain/enterprise/errors/invalid-password-error'
import { Password } from './password'

describe('Password', () => {
  it('should accept a password with 8 characters that has a letter, a number, and a special character', () => {
    const result = Password.create('Abcdef1!')

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.value).toBe('Abcdef1!')
    }
  })

  it('should reject a password shorter than 8 characters', () => {
    const result = Password.create('Abcde1!')

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidPasswordError)
    expect(result.value).toMatchObject({
      message: 'Password must be at least 8 characters.',
    })
  })

  it('should reject a password without a letter', () => {
    const result = Password.create('1234567!')

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidPasswordError)
    expect(result.value).toMatchObject({
      message: 'Password must contain at least one letter.',
    })
  })

  it('should reject a password without a number', () => {
    const result = Password.create('Abcdefg!')

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidPasswordError)
    expect(result.value).toMatchObject({
      message: 'Password must contain at least one number.',
    })
  })

  it('should reject a password without a special character', () => {
    const result = Password.create('Abcdefg1')

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidPasswordError)
    expect(result.value).toMatchObject({
      message: 'Password must contain at least one special character.',
    })
  })

  it('should not count a space as a special character', () => {
    const result = Password.create('Abcdef1 ')

    expect(result.isLeft()).toBe(true)
    expect(result.value).toBeInstanceOf(InvalidPasswordError)
    expect(result.value).toMatchObject({
      message: 'Password must contain at least one special character.',
    })
  })

  it('should count an accented letter as a letter', () => {
    const result = Password.create('ábcdef1!')

    expect(result.isRight()).toBe(true)
    if (result.isRight()) {
      expect(result.value.value).toBe('ábcdef1!')
    }
  })
})
