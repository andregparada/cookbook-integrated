import { SumListQueryParamSpellingsPipe } from './sum-list-query-param-spellings.pipe'

describe('SumListQueryParamSpellingsPipe', () => {
  const pipe = new SumListQueryParamSpellingsPipe([
    'excludeIngredients',
    'tags',
  ])

  it('should join a single bracketed value into the unbracketed name', () => {
    const result = pipe.transform({
      'excludeIngredients[]': 'leite',
    })

    expect(result).toEqual({
      excludeIngredients: 'leite',
    })
  })

  it('should join repeated bracketed values into the unbracketed name', () => {
    const result = pipe.transform({
      'excludeIngredients[]': ['leite', 'ovo'],
    })

    expect(result).toEqual({
      excludeIngredients: ['leite', 'ovo'],
    })
  })

  it('should leave a single unbracketed value unchanged', () => {
    const result = pipe.transform({
      excludeIngredients: 'leite',
    })

    expect(result).toEqual({
      excludeIngredients: 'leite',
    })
  })

  it('should leave repeated unbracketed values unchanged', () => {
    const result = pipe.transform({
      excludeIngredients: ['leite', 'ovo'],
    })

    expect(result).toEqual({
      excludeIngredients: ['leite', 'ovo'],
    })
  })

  it('should sum unbracketed and bracketed values', () => {
    const result = pipe.transform({
      tags: 'lunch',
      'tags[]': ['dinner', 'snack'],
    })

    expect(result).toEqual({
      tags: ['lunch', 'dinner', 'snack'],
    })
  })

  it('should leave a key outside the received list intact', () => {
    const result = pipe.transform({
      query: 'carrot cake',
      'unknown[]': 'x',
      'excludeIngredients[]': 'leite',
    })

    expect(result).toEqual({
      query: 'carrot cake',
      'unknown[]': 'x',
      excludeIngredients: 'leite',
    })
  })
})
