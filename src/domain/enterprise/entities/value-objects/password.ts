import { Either, left, right } from '@/core/either'
import { InvalidPasswordError } from '@/domain/enterprise/errors/invalid-password-error'

const LETTER = /\p{L}/u
const NUMBER = /\p{N}/u

export class Password {
  static readonly MIN_LENGTH = 8

  public readonly value: string

  private constructor(value: string) {
    this.value = value
  }

  static create(value: string): Either<InvalidPasswordError, Password> {
    if (value.length < Password.MIN_LENGTH) {
      return left(
        new InvalidPasswordError(
          `Password must be at least ${Password.MIN_LENGTH} characters.`,
        ),
      )
    }

    if (!LETTER.test(value)) {
      return left(
        new InvalidPasswordError('Password must contain at least one letter.'),
      )
    }

    if (!NUMBER.test(value)) {
      return left(
        new InvalidPasswordError('Password must contain at least one number.'),
      )
    }

    if (!Password.hasSpecialCharacter(value)) {
      return left(
        new InvalidPasswordError(
          'Password must contain at least one special character.',
        ),
      )
    }

    return right(new Password(value))
  }

  private static hasSpecialCharacter(value: string) {
    for (const char of value) {
      if (char !== ' ' && !LETTER.test(char) && !NUMBER.test(char)) {
        return true
      }
    }

    return false
  }
}
