import type { RuntimeNumeric, Unit } from '@meyfa/cadence-utility'
import { runtimeNumeric } from '@meyfa/cadence-utility'
import assert from 'node:assert'
import { describe, it } from 'node:test'
import { makeFacet, makeFacetType, makeNoneType, makeUnionType } from '../../src/type-system/factory.ts'
import type { DataForFacet, DataForFacets, FacetValue, NoneType, NoneValue, Value, ValueForType } from '../../src/type-system/types.ts'
import { expectTypeEquals } from '../test-utils.ts'

const stringFacet = makeFacet<'string', string>('string', {})
const numberFacet = makeFacet<'number', number>('number', {})
const numericFacet = makeFacet<'numeric', RuntimeNumeric<Unit>>('numeric', {})
const decibelFacet = makeFacet<'numeric', RuntimeNumeric<'db'>>('numeric', { unit: 'db' }, {
  format: () => 'numeric(db)'
})
const hertzFacet = makeFacet<'numeric', RuntimeNumeric<'hz'>>('numeric', { unit: 'hz' }, {
  format: () => 'numeric(hz)'
})

const stringType = makeFacetType(stringFacet)
const numberType = makeFacetType(numberFacet)
const stringAndNumberType = makeFacetType(stringFacet, numberFacet)
const numericType = makeFacetType(numericFacet)
const decibelType = makeFacetType(decibelFacet)
const hertzType = makeFacetType(hertzFacet)

const numericUnion = makeUnionType(decibelType, hertzType)

const noneType = makeNoneType()

describe('type-system', () => {
  describe('DataForFacet', () => {
    it('should infer facet data', () => {
      expectTypeEquals<string, DataForFacet<typeof stringFacet>>()
      expectTypeEquals<RuntimeNumeric<Unit>, DataForFacet<typeof numericFacet>>()
    })
  })

  describe('DataForFacets', () => {
    it('should infer facet data', () => {
      expectTypeEquals<[string, number], DataForFacets<[typeof stringFacet, typeof numberFacet]>>()
      expectTypeEquals<[], DataForFacets<[]>>()
    })
  })

  describe('ValueForType', () => {
    it('should infer values for facet types, unions, and none', () => {
      expectTypeEquals<FacetValue<typeof stringFacet>, ValueForType<typeof stringType>>()
      expectTypeEquals<ValueForType<typeof decibelType> | ValueForType<typeof hertzType>, ValueForType<typeof numericUnion>>()
      expectTypeEquals<NoneValue, ValueForType<NoneType>>()
    })
  })

  describe('Facet', () => {
    it('should format facets with default and custom formatting', () => {
      assert.strictEqual(stringFacet.format(), 'string')
      assert.strictEqual(decibelFacet.format(), 'numeric(db)')
    })

    it('should compare facets using identity, custom comparable, and type generics', () => {
      assert.strictEqual(stringFacet.is(stringFacet), true)
      assert.strictEqual(numberFacet.is(numberFacet), true)
      assert.strictEqual(stringFacet.is(numberFacet), false)
      assert.strictEqual(numberFacet.is(stringFacet), false)

      assert.strictEqual(numericFacet.is(decibelFacet), true)
      assert.strictEqual(decibelFacet.is(numericFacet), false)

      const customComparableFacetA = makeFacet<'custom', unknown>('custom', {
        foobar: {
          checkAssignableFrom: (other): boolean => other === customComparableFacetA
        }
      })
      const customComparableFacetB = makeFacet<'custom', unknown>('custom', {
        foobar: {
          checkAssignableFrom: (other): boolean => other === customComparableFacetB
        }
      })

      assert.strictEqual(customComparableFacetA.is(customComparableFacetA), true)
      assert.strictEqual(customComparableFacetA.is(customComparableFacetB), false)

      const unionGenericFacetA = makeFacet<'generic', unknown>('generic', {
        foobar: makeUnionType(decibelType, hertzType)
      })
      const unionGenericFacetB = makeFacet<'generic', unknown>('generic', {
        foobar: makeUnionType(decibelType, hertzType)
      })

      assert.strictEqual(unionGenericFacetA.is(unionGenericFacetB), true)

      const simpleGenericFacet = makeFacet<'generic', unknown>('generic', {
        foobar: decibelType
      })

      assert.strictEqual(unionGenericFacetA.is(simpleGenericFacet), true)
      assert.strictEqual(simpleGenericFacet.is(unionGenericFacetA), false)
    })

    it('should compare facets against types and unions', () => {
      assert.strictEqual(numericFacet.is(decibelType), true)
      assert.strictEqual(decibelFacet.is(numericType), false)
      assert.strictEqual(numericFacet.is(numericUnion), true)
      assert.strictEqual(decibelFacet.is(numericUnion), false)
      assert.strictEqual(numericFacet.is(noneType), false)
      assert.strictEqual(decibelFacet.is(noneType), false)
    })

    it('should check values', () => {
      const pairValue = stringAndNumberType.of('hello', 42)
      const broadRuntimeNumericValue = numericType.of(runtimeNumeric(undefined, 5))
      const decibelValue = decibelType.of(runtimeNumeric('db', 42))

      assert.strictEqual(stringFacet.has(pairValue), true)
      assert.strictEqual(numberFacet.has(pairValue), true)
      assert.strictEqual(decibelFacet.has(decibelValue), true)
      assert.strictEqual(numericFacet.has(decibelValue), true)
      assert.strictEqual(decibelFacet.has(broadRuntimeNumericValue), false)

      const noneValue = noneType.of()

      assert.strictEqual(stringFacet.has(noneValue), false)
      assert.strictEqual(numericFacet.has(noneValue), false)
      assert.strictEqual(decibelFacet.has(noneValue), false)
    })

    it('should retrieve facet data', () => {
      const pairValue = stringAndNumberType.of('hello', 42)
      const broadRuntimeNumericValue = numericType.of(runtimeNumeric(undefined, 5))
      const decibelValue = decibelType.of(runtimeNumeric('db', 42))
      const noneValue = noneType.of()

      assert.strictEqual(stringFacet.get(pairValue), 'hello')
      assert.strictEqual(numberFacet.get(pairValue), 42)
      assert.deepStrictEqual(decibelFacet.get(decibelValue), runtimeNumeric('db', 42))

      assert.throws(() => stringFacet.get(decibelValue), /Value is not assignable to facet: string/)
      assert.throws(() => decibelFacet.get(broadRuntimeNumericValue), /Value is not assignable to facet: numeric/)
      assert.throws(() => numericFacet.get(noneValue), /Value is not assignable to facet: numeric/)
    })

    it('should infer a more specific data type from the value if available', () => {
      const specificValue = decibelType.of(runtimeNumeric('db', 42))
      const specificData = numericFacet.get(specificValue)
      expectTypeEquals<RuntimeNumeric<Unit> & RuntimeNumeric<'db'>, typeof specificData>()
      expectTypeEquals<'db', typeof specificData.unit>()
      assert.strictEqual(specificData.unit, 'db')
      assert.strictEqual(specificData.value, 42)

      const widenedValue: Value = specificValue
      const widenedData = numericFacet.get(widenedValue)
      expectTypeEquals<RuntimeNumeric<Unit>, typeof widenedData>()
      expectTypeEquals<Unit, typeof widenedData.unit>()
      assert.strictEqual(widenedData.unit, 'db')
      assert.strictEqual(widenedData.value, 42)
    })

    it('should narrow values through has()', () => {
      const maybeFacetValue: Value = decibelType.of(runtimeNumeric('db', 42))
      if (!numericFacet.has(maybeFacetValue)) {
        assert.fail('Expected numericFacet.has() to narrow a decibel value')
      }
      const narrowedFacetValue: FacetValue<typeof numericFacet> = maybeFacetValue
      assert.strictEqual(numericFacet.get(narrowedFacetValue).unit, 'db')
    })

    it('should merge facets', () => {
      const collapsedFacet = stringFacet.merge(stringFacet)
      assert.strictEqual(collapsedFacet, stringFacet)

      const incompatibleFacet = stringFacet.merge(numberFacet)
      assert.strictEqual(incompatibleFacet, undefined)

      const customMergeFacet = makeFacet<'custom', unknown>('custom', { generic: 1 }, {
        merge: (other) => {
          const otherGeneric = (other.generics as { generic: number }).generic
          return makeFacet<'custom', unknown>('custom', { generic: otherGeneric + 1 })
        }
      })

      const mergedFacet = customMergeFacet.merge(customMergeFacet)
      assert.strictEqual(mergedFacet?.name, 'custom')
      assert.strictEqual((mergedFacet.generics as { generic: number }).generic, 2)
    })

    it('should intersect facets', () => {
      const collapsedFacet = stringFacet.intersect(stringFacet)
      assert.strictEqual(collapsedFacet, stringFacet)

      const incompatibleFacet = stringFacet.intersect(numberFacet)
      assert.strictEqual(incompatibleFacet, undefined)

      const customIntersectFacet = makeFacet<'custom', unknown>('custom', { generic: 1 }, {
        intersect: (other) => {
          const otherGeneric = (other.generics as { generic: number }).generic
          return makeFacet<'custom', unknown>('custom', { generic: otherGeneric + 1 })
        }
      })

      const intersectedFacet = customIntersectFacet.intersect(customIntersectFacet)
      assert.strictEqual(intersectedFacet?.name, 'custom')
      assert.strictEqual((intersectedFacet.generics as { generic: number }).generic, 2)
    })

    it('should cache the single-facet type returned by type()', () => {
      const facetType = stringFacet.type()
      const facetValue = facetType.of('hello')

      assert.strictEqual(facetType, stringFacet.type())
      assert.strictEqual(facetType.format(), 'string')
      assert.strictEqual(facetType.getFacet('string'), stringFacet)
      assert.strictEqual(facetType.has(facetValue), true)
    })
  })

  describe('FacetType', () => {
    it('should throw if given zero facets', () => {
      assert.throws(() => makeFacetType(), /Expected at least one facet/)
    })

    it('should store facets', () => {
      assert.deepStrictEqual(Array.from(stringAndNumberType.facets.keys()), ['string', 'number'])
      assert.strictEqual(stringAndNumberType.facets.get('string'), stringFacet)
      assert.strictEqual(stringAndNumberType.facets.get('number'), numberFacet)
    })

    it('should format based on facets', () => {
      assert.strictEqual(stringAndNumberType.format(), '(string + number)')
      assert.strictEqual(decibelType.format(), 'numeric(db)')
    })

    it('should compare assignability for exact, broader, incompatible, and other types', () => {
      assert.strictEqual(stringType.is(stringType), true)
      assert.strictEqual(stringType.is(stringAndNumberType), true)
      assert.strictEqual(stringAndNumberType.is(stringType), false)
      assert.strictEqual(stringType.is(numberType), false)

      assert.strictEqual(numericType.is(decibelType), true)
      assert.strictEqual(decibelType.is(numericType), false)
      assert.strictEqual(numericType.is(numericUnion), true)
      assert.strictEqual(decibelType.is(numericUnion), false)

      assert.strictEqual(numericUnion.is(numericUnion), true)

      assert.strictEqual(stringType.is(noneType), false)
      assert.strictEqual(numericType.is(noneType), false)
      assert.strictEqual(decibelType.is(noneType), false)
    })

    it('should create values with data map based on facets', () => {
      const pairValue = stringAndNumberType.of('hello', 42)

      assert.strictEqual(pairValue.type, stringAndNumberType)
      assert.deepStrictEqual(Array.from(pairValue.data.entries()), [
        ['string', 'hello'],
        ['number', 42]
      ])
    })

    it('should check compatibility', () => {
      const pairValue = stringAndNumberType.of('hello', 42)
      const stringValue = stringType.of('hello')

      assert.strictEqual(stringAndNumberType.has(pairValue), true)
      assert.strictEqual(stringType.has(pairValue), true)
      assert.strictEqual(numberType.has(pairValue), true)
      assert.strictEqual(stringAndNumberType.has(stringValue), false)
      assert.strictEqual(numberType.has(stringValue), false)

      const noneValue = noneType.of()

      assert.strictEqual(stringType.has(noneValue), false)
      assert.strictEqual(numberType.has(noneValue), false)
      assert.strictEqual(stringAndNumberType.has(noneValue), false)
    })

    it('should return facets by name', () => {
      assert.strictEqual(stringAndNumberType.getFacet('string'), stringFacet)
      assert.strictEqual(stringAndNumberType.getFacet('number'), numberFacet)
      assert.throws(() => stringAndNumberType.getFacet('missing'), /Facet missing not found in type/)
    })

    it('should reject missing or duplicate names', () => {
      const duplicateStringFacet = makeFacet<'string', number>('string', { variant: true })

      assert.throws(() => makeFacetType(stringFacet, duplicateStringFacet), /Duplicate facet names are not allowed in a type/)
      assert.throws(() => makeFacetType(decibelFacet, hertzFacet), /Duplicate facet names are not allowed in a type/)
    })

    it('should narrow values through has()', () => {
      const maybeTypeValue: Value = decibelType.of(runtimeNumeric('db', 42))
      if (!decibelType.has(maybeTypeValue)) {
        assert.fail('Expected decibelType.has() to narrow a decibel value')
      }
      const narrowedTypeValue: ValueForType<typeof decibelType> = maybeTypeValue
      assert.strictEqual(decibelFacet.get(narrowedTypeValue).unit, 'db')
    })

    it('should merge types with compatible facets', () => {
      const stringAndNumberType = stringType.merge(numberType)
      assert.ok(stringAndNumberType != null)
      assert.deepStrictEqual([...stringAndNumberType.facets.keys()], ['string', 'number'])

      const numberAndStringType = numberType.merge(stringType)
      assert.ok(numberAndStringType != null)
      assert.deepStrictEqual([...numberAndStringType.facets.keys()], ['number', 'string'])

      const mergedSame = stringAndNumberType.merge(numberAndStringType)
      assert.ok(mergedSame != null)
      assert.deepStrictEqual([...mergedSame.facets.keys()], ['string', 'number'])

      const incompatibleMerge = decibelType.merge(hertzType)
      assert.strictEqual(incompatibleMerge, undefined)

      const mergeWithNoneType = stringAndNumberType.merge(noneType)
      assert.strictEqual(mergeWithNoneType, undefined)
    })

    it('should intersect types with compatible facets', () => {
      const intersectedWithString = stringAndNumberType.intersect(stringType)
      assert.ok(intersectedWithString != null)
      assert.deepStrictEqual([...intersectedWithString.facets.keys()], ['string'])

      const intersectedWithNumber = stringAndNumberType.intersect(numberType)
      assert.ok(intersectedWithNumber != null)
      assert.deepStrictEqual([...intersectedWithNumber.facets.keys()], ['number'])

      const intersectedSame = stringAndNumberType.intersect(stringAndNumberType)
      assert.ok(intersectedSame != null)
      assert.deepStrictEqual([...intersectedSame.facets.keys()], ['string', 'number'])

      const incompatibleIntersect = decibelType.intersect(hertzType)
      assert.strictEqual(incompatibleIntersect, undefined)

      const stringAndDecibelType = makeFacetType(stringFacet, decibelFacet)
      const intersectedWithDecibel = stringAndDecibelType.intersect(stringAndNumberType)
      assert.ok(intersectedWithDecibel != null)
      assert.deepStrictEqual([...intersectedWithDecibel.facets.keys()], ['string'])

      const intersectWithNoneType = stringAndNumberType.intersect(noneType)
      assert.strictEqual(intersectWithNoneType, undefined)
    })
  })

  describe('UnionType', () => {
    it('should throw if given zero members', () => {
      assert.throws(() => makeUnionType(), /Expected at least one member/)
    })

    it('should store members', () => {
      const primitiveUnion = makeUnionType(stringType, numberType)
      assert.deepStrictEqual(primitiveUnion.members, [stringType, numberType])

      const noneUnion = makeUnionType(noneType)
      assert.deepStrictEqual(noneUnion.members, [noneType])

      const primitiveAndNoneUnion = makeUnionType(stringType, noneType)
      assert.deepStrictEqual(primitiveAndNoneUnion.members, [stringType, noneType])
    })

    it('should format based on members', () => {
      const primitiveUnion = makeUnionType(stringType, numberType)
      assert.strictEqual(primitiveUnion.format(), '(string | number)')
      assert.strictEqual(numericUnion.format(), '(numeric(db) | numeric(hz))')

      const singleMemberUnion = makeUnionType(stringType)
      assert.strictEqual(singleMemberUnion.format(), 'string')

      const noneUnion = makeUnionType(noneType)
      assert.strictEqual(noneUnion.format(), 'none')

      const primitiveAndNoneUnion = makeUnionType(stringType, noneType)
      assert.strictEqual(primitiveAndNoneUnion.format(), '(string | none)')
    })

    it('should compare assignability against members and other unions', () => {
      const primitiveUnion = makeUnionType(stringType, numberType)
      const widerUnion = makeUnionType(stringType, numberType, decibelType)
      const narrowerUnion = makeUnionType(stringType)

      assert.strictEqual(primitiveUnion.is(primitiveUnion), true)
      assert.strictEqual(primitiveUnion.is(stringType), true)
      assert.strictEqual(primitiveUnion.is(numberType), true)
      assert.strictEqual(primitiveUnion.is(stringAndNumberType), true)
      assert.strictEqual(primitiveUnion.is(widerUnion), false)
      assert.strictEqual(primitiveUnion.is(narrowerUnion), true)
      assert.strictEqual(narrowerUnion.is(primitiveUnion), false)
      assert.strictEqual(primitiveUnion.is(decibelType), false)

      const noneUnion = makeUnionType(noneType)

      assert.strictEqual(noneUnion.is(noneUnion), true)
      assert.strictEqual(primitiveUnion.is(noneUnion), false)
      assert.strictEqual(noneUnion.is(primitiveUnion), false)
    })

    it('should accept values from any compatible member type', () => {
      const primitiveUnion = makeUnionType(stringType, numberType)
      const stringValue = stringType.of('hello')
      const pairValue = stringAndNumberType.of('hello', 42)
      const decibelValue = decibelType.of(runtimeNumeric('db', 42))
      const broadRuntimeNumericValue = numericType.of(runtimeNumeric(undefined, 5))

      assert.strictEqual(primitiveUnion.has(stringValue), true)
      assert.strictEqual(primitiveUnion.has(pairValue), true)
      assert.strictEqual(primitiveUnion.has(decibelValue), false)

      assert.strictEqual(numericUnion.has(decibelValue), true)
      assert.strictEqual(numericUnion.has(broadRuntimeNumericValue), false)

      const noneValue = noneType.of()

      assert.strictEqual(primitiveUnion.has(noneValue), false)
      assert.strictEqual(numericUnion.has(noneValue), false)

      const primitiveAndNoneUnion = makeUnionType(stringType, noneType)
      assert.strictEqual(primitiveAndNoneUnion.has(noneValue), true)
      assert.strictEqual(primitiveAndNoneUnion.has(stringValue), true)
    })

    it('should narrow values through has()', () => {
      const maybeUnionValue: Value = hertzType.of(runtimeNumeric('hz', 1000))
      if (!numericUnion.has(maybeUnionValue)) {
        assert.fail('Expected numericUnion.has() to narrow a member value')
      }
      assert.strictEqual(numericFacet.get(maybeUnionValue).unit, 'hz')
    })
  })

  describe('NoneType', () => {
    it('should create a NoneType', () => {
      const noneType = makeNoneType()
      expectTypeEquals<NoneType, typeof noneType>()
      assert.strictEqual(noneType.kind, 'NoneType')
    })

    it('should format as "none"', () => {
      const noneType = makeNoneType()
      assert.strictEqual(noneType.format(), 'none')
    })

    it('should be assignable from itself', () => {
      const noneTypeA = makeNoneType()
      const noneTypeB = makeNoneType()
      assert.strictEqual(noneTypeA.is(noneTypeB), true)
      assert.strictEqual(noneTypeB.is(noneTypeA), true)
    })

    it('should not be assignable to or from any other type', () => {
      const noneType = makeNoneType()

      assert.strictEqual(noneType.is(numberType), false)
      assert.strictEqual(noneType.is(stringType), false)
      assert.strictEqual(numberType.is(noneType), false)
      assert.strictEqual(stringType.is(noneType), false)
    })

    it('should create a NoneValue', () => {
      const noneType = makeNoneType()
      const noneValue = noneType.of()
      expectTypeEquals<NoneValue, typeof noneValue>()
      assert.strictEqual(noneValue.type, noneType)
    })

    it('should merge only with itself', () => {
      const noneTypeA = makeNoneType()
      const noneTypeB = makeNoneType()
      const merged = noneTypeA.merge(noneTypeB)
      expectTypeEquals<NoneType | undefined, typeof merged>()
      assert.strictEqual(merged, noneTypeA)

      assert.strictEqual(noneTypeA.merge(numberType), undefined)
    })

    it('should intersect only with itself', () => {
      const noneTypeA = makeNoneType()
      const noneTypeB = makeNoneType()
      const intersected = noneTypeA.intersect(noneTypeB)
      expectTypeEquals<NoneType | undefined, typeof intersected>()
      assert.strictEqual(intersected, noneTypeA)

      assert.strictEqual(noneTypeA.intersect(stringType), undefined)
    })
  })

  describe('FacetValue', () => {
    it('should keep its originating type and per-facet data map', () => {
      const value = stringAndNumberType.of('hello', 42)
      const data = value.data as ReadonlyMap<string, unknown>

      assert.strictEqual(value.type, stringAndNumberType)
      assert.strictEqual(value.data.get('string'), 'hello')
      assert.strictEqual(value.data.get('number'), 42)
      assert.strictEqual(data.has('missing'), false)
    })
  })

  describe('NoneValue', () => {
    it('should keep its originating type', () => {
      const noneType = makeNoneType()
      const noneValue = noneType.of()

      assert.strictEqual(noneValue.type, noneType)
    })
  })
})
