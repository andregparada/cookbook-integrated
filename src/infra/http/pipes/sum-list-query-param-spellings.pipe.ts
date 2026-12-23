import { PipeTransform } from '@nestjs/common'

type QueryRecord = Record<string, unknown>

function isQueryRecord(value: unknown): value is QueryRecord {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function toValueList(value: unknown): unknown[] {
  if (value === undefined) {
    return []
  }

  return Array.isArray(value) ? [...value] : [value]
}

function fromValueList(values: unknown[]): unknown {
  if (values.length === 1) {
    return values[0]
  }

  return values
}

export class SumListQueryParamSpellingsPipe implements PipeTransform {
  constructor(private readonly listQueryParamNames: readonly string[]) {}

  transform(value: unknown) {
    if (!isQueryRecord(value)) {
      return value
    }

    const query: QueryRecord = { ...value }

    for (const name of this.listQueryParamNames) {
      const bracketedName = `${name}[]`

      if (!(bracketedName in query)) {
        continue
      }

      const summedValues = [
        ...toValueList(query[name]),
        ...toValueList(query[bracketedName]),
      ]

      delete query[bracketedName]
      query[name] = fromValueList(summedValues)
    }

    return query
  }
}
