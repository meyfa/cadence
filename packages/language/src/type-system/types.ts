export type Type = FacetType | UnionType | NoneType
export type AtomicType = FacetType | NoneType

declare const facetDataType: unique symbol

export interface FacetType<Facets extends readonly Facet[] = readonly Facet[]> {
  readonly kind: 'FacetType'
  readonly facets: ReadonlyMap<string, Facet>

  readonly format: () => string
  readonly is: (other: Type) => boolean
  readonly has: (value: Value) => value is ValueForType<FacetType<Facets>>
  readonly of: (...data: DataForFacets<Facets>) => ValueForType<FacetType<Facets>>

  readonly merge: (other: AtomicType) => FacetType | undefined
  readonly intersect: (other: AtomicType) => FacetType | undefined

  readonly getFacet: (name: string) => Facets[number]
}

export interface UnionType<Members extends readonly AtomicType[] = readonly AtomicType[]> {
  readonly kind: 'UnionType'
  readonly members: Members

  readonly format: () => string
  readonly is: (other: Type) => boolean
  readonly has: (value: Value) => value is ValueForType<UnionType<Members>>
}

export interface NoneType {
  readonly kind: 'NoneType'

  readonly format: () => string
  readonly is: (other: Type) => boolean
  readonly has: (value: Value) => value is NoneValue
  readonly of: () => NoneValue

  readonly merge: (other: AtomicType) => NoneType | undefined
  readonly intersect: (other: AtomicType) => NoneType | undefined
}

export interface Facet<Name extends string = string, Data = unknown> {
  readonly kind: 'Facet'
  readonly name: Name
  readonly generics: Generics

  readonly format: () => string
  readonly is: (other: Facet | Type) => boolean
  readonly has: (value: Value) => value is FacetValue<Facet<Name, Data>>
  readonly get: <const V extends Value>(value: V) => SpecificFacetDataForValue<V, Name, Data>

  readonly merge: (other: Facet) => Facet | undefined
  readonly intersect: (other: Facet) => Facet | undefined

  readonly type: () => FacetType<[Facet<Name, Data>]>

  readonly normalize?: (data: unknown) => Data

  // used for type inference of facet data, not actually present at runtime
  readonly [facetDataType]?: Data
}

export type Value = FacetValue | NoneValue

export interface FacetValue<Facets extends Facet = Facet> {
  readonly type: FacetType
  readonly data: ReadonlyMap<Facets['name'], unknown>
}

export interface NoneValue {
  readonly type: NoneType
}

// helper types for facet generics

export type IdentityComparable = string | number | boolean | undefined

export interface CustomComparable {
  readonly checkAssignableFrom: (other: unknown) => boolean
}

export type GenericValue = IdentityComparable | Type | CustomComparable
export type Generics = Readonly<Record<string, GenericValue>>

// inference helpers

export type DataForFacet<F> = F extends { readonly [facetDataType]?: infer Data } ? Data : never

export type DataForFacets<Facets> =
  Facets extends readonly [infer F, ...infer R]
    ? F extends Facet<string, infer Data>
      ? [Data, ...DataForFacets<R>]
      : never
    : []

export type ValueForType<T> =
  T extends FacetType<infer Facets>
    ? FacetValue<Facets[number]>
    : T extends UnionType<infer Members>
      ? ValueForType<Members[number]>
      : T extends NoneType
        ? NoneValue
        : never

export type FacetByName<Facets, Name extends string> =
  Extract<Facets, { readonly name: Name }>

export type FacetDataByName<Facets, Name extends string> =
  DataForFacet<FacetByName<Facets, Name>>

type UntypedFacetDataFallback<Facets, Fallback> =
  Facets extends { readonly name: string }
    ? string extends Facets['name']
      ? Fallback
      : never
    : never

export type SpecificFacetDataForValue<V extends Value, Name extends string, Fallback> = V extends FacetValue<infer Facets>
  ? [FacetDataByName<Facets, Name>] extends [never]
      ? UntypedFacetDataFallback<Facets, Fallback>
      : Fallback & FacetDataByName<Facets, Name>
  : Fallback
