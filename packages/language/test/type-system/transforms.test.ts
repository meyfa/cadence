import assert from 'node:assert'
import { describe, it } from 'node:test'
import { NumberFacet } from '../../src/type-system/base/number.ts'
import { RecordFacet } from '../../src/type-system/base/record.ts'
import { StringFacet } from '../../src/type-system/base/string.ts'
import { makeFacetType, makeNoneType, makeUnionType } from '../../src/type-system/factory.ts'
import { computeTypeUnion, getPossibleTypeAtoms, intersectTypes, joinTypes, mergeTypes } from '../../src/type-system/transforms.ts'

describe('type-system/transforms.ts', () => {
  describe('getTypeAtoms()', () => {
    it('should return the type itself for a FacetType', () => {
      const facetType = makeFacetType(NumberFacet.with('hz'), RecordFacet.with({
        foo: StringFacet.type()
      }))

      const atoms = getPossibleTypeAtoms(facetType)
      assert.strictEqual(atoms.length, 1)
      assert.strictEqual(atoms[0], facetType)
    })

    it('should return the type itself for NoneType', () => {
      const noneType = makeNoneType()

      const atoms = getPossibleTypeAtoms(noneType)
      assert.strictEqual(atoms.length, 1)
      assert.strictEqual(atoms[0], noneType)
    })

    it('should return the members for a UnionType', () => {
      const facetType1 = makeFacetType(NumberFacet.with('hz'), RecordFacet.with({
        foo: StringFacet.type()
      }))

      const facetType2 = makeFacetType(NumberFacet.with('khz'), RecordFacet.with({
        bar: StringFacet.type()
      }))

      const noneType = makeNoneType()

      const unionType = makeUnionType(facetType1, facetType2, noneType)

      const atoms = getPossibleTypeAtoms(unionType)
      assert.strictEqual(atoms.length, 3)
      assert.strictEqual(atoms[0], facetType1)
      assert.strictEqual(atoms[1], facetType2)
      assert.strictEqual(atoms[2], noneType)
    })
  })

  describe('computeTypeUnion()', () => {
    it('should throw an error for an empty set of types', () => {
      assert.throws(() => computeTypeUnion([]), /Cannot compute union of an empty set of types/)
    })

    it('should return the single type for a single type', () => {
      const facetType = makeFacetType(NumberFacet.with('hz'), RecordFacet.with({
        foo: StringFacet.type()
      }))

      const facetTypeUnion = computeTypeUnion([facetType])
      assert.strictEqual(facetTypeUnion, facetType)

      const noneType = makeNoneType()
      const noneTypeUnion = computeTypeUnion([noneType])
      assert.strictEqual(noneTypeUnion, noneType)
    })

    it('should return a union type for multiple atomic types', () => {
      const facetType1 = makeFacetType(NumberFacet.with('hz'), RecordFacet.with({
        foo: StringFacet.type()
      }))

      const facetType2 = makeFacetType(NumberFacet.with('khz'), RecordFacet.with({
        bar: StringFacet.type()
      }))

      const noneType = makeNoneType()

      const unionType = computeTypeUnion([facetType1, facetType2, noneType])
      assert.strictEqual(unionType.kind, 'UnionType')
      assert.strictEqual(unionType.members.length, 3)
      assert.strictEqual(unionType.members[0], facetType1)
      assert.strictEqual(unionType.members[1], facetType2)
      assert.strictEqual(unionType.members[2], noneType)
    })

    it('should remove duplicate types when computing the union', () => {
      const facetType1 = makeFacetType(NumberFacet.with('hz'), RecordFacet.with({
        foo: StringFacet.type()
      }))

      const facetType2 = StringFacet.type()
      const facetType3 = StringFacet.type()

      // duplicate of facetType1
      const facetType4 = makeFacetType(NumberFacet.with('hz'), RecordFacet.with({
        foo: StringFacet.type()
      }))

      const facetType5 = makeFacetType(StringFacet, RecordFacet.with({
        bar: NumberFacet.type()
      }))

      const noneType1 = makeNoneType()
      const noneType2 = makeNoneType()

      const unionType = computeTypeUnion([facetType1, facetType2, facetType3, facetType4, facetType5, noneType1, noneType2])
      assert.strictEqual(unionType.kind, 'UnionType')
      assert.strictEqual(unionType.members.length, 4)
      assert.strictEqual(unionType.members[0], facetType1)
      assert.strictEqual(unionType.members[1], facetType2)
      assert.strictEqual(unionType.members[2], facetType5)
      assert.strictEqual(unionType.members[3], noneType1)
    })

    it('should flatten nested union types', () => {
      const noneType1 = makeNoneType()
      const noneType2 = makeNoneType()

      const facetType1 = makeFacetType(NumberFacet.with('hz'), RecordFacet.with({
        foo: StringFacet.type()
      }))

      const facetType2 = StringFacet.type()

      // duplicate of facetType1
      const facetType3 = makeFacetType(NumberFacet.with('hz'), RecordFacet.with({
        foo: StringFacet.type()
      }))

      // Nested union with duplicates
      const nestedUnionType = makeUnionType(facetType1, facetType2, facetType3, noneType1)
      assert.strictEqual(nestedUnionType.members.length, 4)

      const facetType4 = makeFacetType(StringFacet, RecordFacet.with({
        bar: NumberFacet.type()
      }))

      // duplicate of facetType2
      const facetType5 = StringFacet.type()

      // The input has multiple duplicates:
      // - facetType1 (nested) and facetType3 (nested) are duplicates
      // - facetType2 (nested) and facetType5 (top-level) are duplicates
      // - noneType1 (nested) and noneType2 (top-level) are duplicates
      // - nestedUnionType also appears twice
      //
      // The expected output should have only unique types:
      // - facetType1
      // - facetType2
      // - facetType4
      // - noneType1

      const unionType = computeTypeUnion([nestedUnionType, facetType4, facetType5, noneType2, nestedUnionType])

      assert.strictEqual(unionType.kind, 'UnionType')
      assert.strictEqual(unionType.members.length, 4)
      assert.strictEqual(unionType.members[0], facetType1)
      assert.strictEqual(unionType.members[1], facetType2)
      assert.strictEqual(unionType.members[2], noneType1)
      assert.strictEqual(unionType.members[3], facetType4)
    })

    it('should not flatten types that are strictly subtypes of each other', () => {
      const facetType1 = makeFacetType(StringFacet)
      const facetType2 = makeFacetType(StringFacet, RecordFacet.with({
        foo: NumberFacet.with(undefined).type()
      }))
      const facetType3 = makeFacetType(StringFacet, RecordFacet.with({
        foo: NumberFacet.with(undefined).type(),
        bar: StringFacet.type()
      }))

      const unionType = computeTypeUnion([facetType1, facetType2, facetType3])
      assert.strictEqual(unionType.kind, 'UnionType')
      assert.strictEqual(unionType.members.length, 3)
      assert.strictEqual(unionType.members[0], facetType1)
      assert.strictEqual(unionType.members[1], facetType2)
      assert.strictEqual(unionType.members[2], facetType3)
    })
  })

  describe('joinTypes()', () => {
    it('should return the first type for equivalent types', () => {
      const stringType1 = StringFacet.type()
      const stringType2 = makeFacetType(StringFacet)

      assert.strictEqual(joinTypes(stringType1, stringType2), stringType1)
    })

    it('should return the more general type regardless of argument order', () => {
      const stringType = StringFacet.type()
      const stringAndNumberType = makeFacetType(StringFacet, NumberFacet.with('hz'))

      assert.strictEqual(joinTypes(stringType, stringAndNumberType), stringType)
      assert.strictEqual(joinTypes(stringAndNumberType, stringType), stringType)
    })

    it('should return the more general record type', () => {
      const recordWithStringAndNumber = makeFacetType(RecordFacet.with({
        a: StringFacet.type(),
        b: NumberFacet.type()
      }))
      const recordWithString = makeFacetType(RecordFacet.with({
        a: StringFacet.type()
      }))

      assert.strictEqual(joinTypes(recordWithStringAndNumber, recordWithString), recordWithString)
    })

    it('should return a union for distinct record types', () => {
      const recordWithStringAndNumber = makeFacetType(RecordFacet.with({
        a: StringFacet.type(),
        b: NumberFacet.type()
      }))
      const recordWithNumber = makeFacetType(RecordFacet.with({
        a: NumberFacet.type()
      }))

      const joined = joinTypes(recordWithStringAndNumber, recordWithNumber)

      assert.strictEqual(joined.kind, 'UnionType')
      assert.strictEqual(joined.members.length, 2)
      assert.strictEqual(joined.members[0], recordWithStringAndNumber)
      assert.strictEqual(joined.members[1], recordWithNumber)
    })

    it('should return a union for unrelated types', () => {
      const stringType = StringFacet.type()
      const numberType = NumberFacet.type()

      const joined = joinTypes(stringType, numberType)

      assert.strictEqual(joined.kind, 'UnionType')
      assert.strictEqual(joined.members.length, 2)
      assert.strictEqual(joined.members[0], stringType)
      assert.strictEqual(joined.members[1], numberType)
    })
  })

  describe('mergeTypes()', () => {
    it('should merge two compatible facet types', () => {
      const stringType = StringFacet.type()
      const numberType = NumberFacet.with('hz').type()

      const merged = mergeTypes(stringType, numberType)

      assert.ok(merged != null)
      assert.strictEqual(merged.format(), '(string + number.hz)')
    })

    it('should merge two NoneTypes into a single NoneType', () => {
      const noneType1 = makeNoneType()
      const noneType2 = makeNoneType()

      const mergedNone = mergeTypes(noneType1, noneType2)

      assert.ok(mergedNone != null)
      assert.strictEqual(mergedNone.format(), 'none')
    })

    it('should distribute merges over unions and normalize the result', () => {
      const stringType = StringFacet.type()
      const hertzType = NumberFacet.with('hz').type()
      const decibelType = NumberFacet.with('db').type()
      const numericUnion = makeUnionType(hertzType, decibelType)

      const merged = mergeTypes(stringType, numericUnion)

      assert.strictEqual(merged?.format(), '((string + number.hz) | (string + number.db))')
    })

    it('should return undefined when no atomic pair can be merged', () => {
      const hertzType = NumberFacet.with('hz').type()
      const decibelType = NumberFacet.with('db').type()

      assert.strictEqual(mergeTypes(hertzType, decibelType), undefined)

      const noneType = makeNoneType()

      assert.strictEqual(mergeTypes(hertzType, noneType), undefined)
      assert.strictEqual(mergeTypes(decibelType, noneType), undefined)
    })
  })

  describe('intersectTypes()', () => {
    it('should intersect two compatible facet types', () => {
      const stringType = StringFacet.type()
      const stringAndNumberType = makeFacetType(StringFacet, NumberFacet.with('hz'))

      const intersected = intersectTypes(stringType, stringAndNumberType)

      assert.strictEqual(intersected?.format(), 'string')
    })

    it('should intersect two NoneTypes into a single NoneType', () => {
      const noneType1 = makeNoneType()
      const noneType2 = makeNoneType()

      const intersectedNone = intersectTypes(noneType1, noneType2)

      assert.ok(intersectedNone != null)
      assert.strictEqual(intersectedNone.format(), 'none')
    })

    it('should distribute intersections over unions and normalize the result', () => {
      const hertzType = NumberFacet.with('hz').type()
      const decibelType = NumberFacet.with('db').type()
      const numericUnion = makeUnionType(hertzType, decibelType)
      const numberType = NumberFacet.type()

      const intersected = intersectTypes(numericUnion, numberType)

      assert.strictEqual(intersected?.format(), 'number')
    })

    it('should return undefined when no atomic pair can be intersected', () => {
      const stringType = StringFacet.type()
      const numberType = NumberFacet.type()

      assert.strictEqual(intersectTypes(stringType, numberType), undefined)

      const noneType = makeNoneType()

      assert.strictEqual(intersectTypes(stringType, noneType), undefined)
      assert.strictEqual(intersectTypes(numberType, noneType), undefined)
    })
  })
})
