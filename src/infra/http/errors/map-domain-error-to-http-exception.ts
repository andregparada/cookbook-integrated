import { NotAllowedError } from '@/core/errors/errors/not-allowed-error'
import { UnauthenticatedError } from '@/core/errors/errors/unauthenticated-error'
import { ResourceNotFoundError } from '@/core/errors/errors/resource-not-found-error'
import { ChefAlreadyExistsError } from '@/domain/application/use-cases/errors/chef-already-exists-error'
import { WrongCredentialsError } from '@/domain/application/use-cases/errors/wrong-credentials-error'
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common'

type DomainErrorConstructor = new (...args: never[]) => Error
type HttpExceptionConstructor = new (message: string) => HttpException

const HTTP_EXCEPTION_BY_ERROR: Array<
  [DomainErrorConstructor, HttpExceptionConstructor]
> = [
  [ResourceNotFoundError, NotFoundException],
  [NotAllowedError, ForbiddenException],
  [WrongCredentialsError, UnauthorizedException],
  [UnauthenticatedError, UnauthorizedException],
  [ChefAlreadyExistsError, ConflictException],
]

export function mapDomainErrorToHttpException(error: unknown): HttpException {
  for (const [ErrorType, Exception] of HTTP_EXCEPTION_BY_ERROR) {
    if (error instanceof ErrorType) {
      return new Exception(error.message)
    }
  }

  if (error instanceof Error) {
    return new BadRequestException(error.message)
  }

  return new BadRequestException()
}
