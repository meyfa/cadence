import assert from 'node:assert'
import { describe, it } from 'node:test'
import { RecordBuilder } from '../../../src/compiler/generator/properties.ts'
import { RecordFacet } from '../../../src/type-system/base/record.ts'
import { makeNoneType } from '../../../src/type-system/factory.ts'

describe('compiler/generator/properties.ts', () => {
  it('should preserve NoneValue properties and their types', () => {
    const noneType = makeNoneType()
    const noneValue = noneType.of()
    const builder = new RecordBuilder()

    builder.set('value', noneValue)

    const recordType = builder.facet.type()
    const recordValue = recordType.of(builder.record)

    assert.strictEqual(RecordFacet.detail(recordType).value, noneType)
    assert.strictEqual(RecordFacet.get(recordValue).value, noneValue)
  })
})
