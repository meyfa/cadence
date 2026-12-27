import type { ParameterError } from '../../type-system/base/function.ts'
import { AutomationFacet } from '../../type-system/domain/automation.ts'
import { CurveFacet } from '../../type-system/domain/curve.ts'
import { InstrumentFacet } from '../../type-system/domain/instrument.ts'
import { ParameterFacet } from '../../type-system/domain/parameter.ts'
import { PatternFacet } from '../../type-system/domain/pattern.ts'
import { RoutingFacet } from '../../type-system/domain/routing.ts'
import { isFacetType } from '../../type-system/guards.ts'
import { Functions } from '../../type-system/helpers.ts'
import { makeSchema } from '../../type-system/schema.ts'
import { getPossibleTypeAtoms } from '../../type-system/transforms.ts'
import type { Type, Value } from '../../type-system/types.ts'
import { assert } from '../assert.ts'

const play = Functions.of({
  parameters: makeSchema([
    { name: 'target', type: InstrumentFacet.type(), required: true },
    { name: 'pattern', type: PatternFacet.type(), required: true }
  ]),
  returnType: RoutingFacet.type(),
  capabilities: { mayBlock: false }
}, {
  summary: 'Sends notes from a pattern to the target instrument.',
  invoke: (_context, { target, pattern }) => {
    const targetValue = InstrumentFacet.get(target)
    const patternValue = PatternFacet.get(pattern)

    return RoutingFacet.type().of({
      source: {
        type: 'pattern',
        value: patternValue
      },
      destination: {
        type: 'instrument',
        id: targetValue.id
      }
    })
  }
})

const automate = Functions.of({
  parameters: makeSchema([
    { name: 'target', type: ParameterFacet.type(), required: true },
    { name: 'curve', type: CurveFacet.type(), required: true }
  ]),
  returnType: AutomationFacet.type(),
  capabilities: { mayBlock: false },
  check: (args: ReadonlyMap<string, Type>) => {
    const errors: ParameterError[] = []

    const targetType = args.get('target')
    const curveType = args.get('curve')

    if (targetType == null || curveType == null) {
      return errors
    }

    for (const targetAtom of getPossibleTypeAtoms(targetType)) {
      assert(isFacetType(targetAtom))

      const targetUnit = ParameterFacet.detail(targetAtom)
      const match = getPossibleTypeAtoms(curveType).every((curveAtom) => {
        assert(isFacetType(curveAtom))
        return CurveFacet.detail(curveAtom) === targetUnit
      })

      if (!match) {
        errors.push({
          parameter: 'curve',
          message: `Expected type ${CurveFacet.with(targetUnit).format()} for argument "curve", got ${curveType.format()}`
        })
        break
      }
    }

    return errors
  }
}, {
  summary: 'Automates a parameter with a curve over time.',
  invoke: (_context, { target, curve }) => {
    const targetValue = ParameterFacet.get(target)
    const curveValue = CurveFacet.get(curve)

    return AutomationFacet.type().of({
      parameterId: targetValue.id,
      curve: curveValue
    })
  }
})

export const globalBuiltins: ReadonlyMap<string, Value> = new Map([
  ['play', play],
  ['automate', automate]
])
