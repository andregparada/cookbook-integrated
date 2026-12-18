import { Entity } from '@/core/entities/entity'
import { UniqueEntityID } from '@/core/entities/unique-entity-id'
import { Optional } from '@/core/types/optional'

export enum MeasurementUnit {
  GRAM = 'gram',
  KILOGRAM = 'kilogram',
  MILLILITER = 'milliliter',
  LITER = 'liter',
  CUP = 'cup',
  TABLESPOON = 'tablespoon',
  TEASPOON = 'teaspoon',
  PINCH = 'pinch',
  DASH = 'dash',
  DROP = 'drop',
  GLASS = 'glass',
  BOWL = 'bowl',
  UNIT = 'unit',
  CLOVE = 'clove',
  SLICE = 'slice',
  PIECE = 'piece',
  BUNCH = 'bunch',
  SPRIG = 'sprig',
  HEAD = 'head',
  STALK = 'stalk',
  CAN = 'can',
  JAR = 'jar',
  BOTTLE = 'bottle',
  BOX = 'box',
  PACKAGE = 'package',
  SACHET = 'sachet',
  TO_TASTE = 'to_taste',
}

// TODO: tentar lembrar o que eu queria acrescentar aqui
export interface RecipeIngredientProps {
  recipeId: UniqueEntityID
  ingredientId: UniqueEntityID
  amount: number | null
  unit: MeasurementUnit
  position: number
  note: string | null
  optional: boolean
}

export class RecipeIngredient extends Entity<RecipeIngredientProps> {
  get recipeId() {
    return this.props.recipeId
  }

  get ingredientId() {
    return this.props.ingredientId
  }

  get amount() {
    return this.props.amount
  }

  get unit() {
    return this.props.unit
  }

  get position() {
    return this.props.position
  }

  get note() {
    return this.props.note
  }

  get optional() {
    return this.props.optional
  }

  hasValidMeasurement(): boolean {
    return this.unit === MeasurementUnit.TO_TASTE
      ? this.amount === null
      : this.amount !== null && this.amount > 0
  }

  static create(
    props: Optional<RecipeIngredientProps, 'optional'>,
    id?: UniqueEntityID,
  ) {
    const recipeIngredient = new RecipeIngredient(
      {
        ...props,
        optional: props.optional ?? false,
      },
      id,
    )
    return recipeIngredient
  }
}
