import type { CustomComparable, Facet, FacetType, FacetValue, GenericValue, NoneType, NoneValue, Type, UnionType, Value } from './types.ts'

const FacetKind: Facet['kind'] = 'Facet'

const FacetTypeKind: FacetType['kind'] = 'FacetType'
const UnionTypeKind: UnionType['kind'] = 'UnionType'
const NoneTypeKind: Type['kind'] = 'NoneType'

export const isFacet = (object: Type | Facet): object is Facet => {
  return object.kind === FacetKind
}

export const isType = (object: Type | Facet): object is Type => {
  return object.kind !== FacetKind
}

export const isFacetType = (type: Type): type is FacetType => {
  return type.kind === FacetTypeKind
}

export const isUnionType = (type: Type): type is UnionType => {
  return type.kind === UnionTypeKind
}

export const isNoneType = (type: Type): type is NoneType => {
  return type.kind === NoneTypeKind
}

export const isAtomicType = (type: Type): type is FacetType | NoneType => {
  return isFacetType(type) || isNoneType(type)
}

export const isGenericType = (value: GenericValue): value is Type => {
  return typeof value === 'object' && 'kind' in value && (isNoneType(value) || isUnionType(value) || isFacetType(value))
}

export const isGenericCustomComparable = (value: GenericValue): value is CustomComparable => {
  return typeof value === 'object' && 'checkAssignableFrom' in value
}

export const isFacetValue = (value: Value): value is FacetValue => {
  return !isNoneType(value.type)
}

export const isNoneValue = (value: Value): value is NoneValue => {
  return isNoneType(value.type)
}
