import type { ast } from '@meyfa/cadence-ast'
import { concatPatterns, multiplyPattern } from '@meyfa/cadence-core'
import type { Numeric, Unit } from '@meyfa/cadence-utility'
import { BooleanFacet } from '../../type-system/base/boolean.ts'
import { NumberFacet } from '../../type-system/base/number.ts'
import { StringFacet } from '../../type-system/base/string.ts'
import { PatternFacet } from '../../type-system/domain/pattern.ts'
import { Numbers } from '../../type-system/helpers.ts'
import type { Type, Value } from '../../type-system/types.ts'
import { fail } from '../assert.ts'
import { areTypesEqualityComparable, areTypesRelationallyComparable, areValuesEqual, compareValues } from './comparison.ts'
import { liftOverAtomicFacets } from './lifting.ts'

export interface BinaryOperation {
  readonly operator: ast.BinaryOperator
  readonly check: (left: Type, right: Type) => Type | undefined
  readonly compute: (left: Value, right: Value) => Value
}

const add: BinaryOperation = {
  operator: '+',

  check: (left, right) => liftOverAtomicFacets(left, right, (left, right) => {
    if (StringFacet.is(left) && StringFacet.is(right)) {
      return StringFacet.type()
    }

    if (PatternFacet.is(left) && PatternFacet.is(right)) {
      return PatternFacet.type()
    }

    if (NumberFacet.is(left) && NumberFacet.is(right)) {
      const leftUnit = NumberFacet.detail(left)
      const rightUnit = NumberFacet.detail(right)
      if (leftUnit === rightUnit) {
        return NumberFacet.with(leftUnit).type()
      }
    }

    return undefined
  }),

  compute: (left, right) => {
    if (StringFacet.has(left) && StringFacet.has(right)) {
      const leftData = StringFacet.get(left)
      const rightData = StringFacet.get(right)
      return StringFacet.type().of(leftData + rightData)
    }

    if (PatternFacet.has(left) && PatternFacet.has(right)) {
      const leftData = PatternFacet.get(left)
      const rightData = PatternFacet.get(right)
      return PatternFacet.type().of(concatPatterns([leftData, rightData]))
    }

    if (NumberFacet.has(left) && NumberFacet.has(right)) {
      const leftData = NumberFacet.get(left)
      const rightData = NumberFacet.get(right)
      return Numbers.of({
        unit: leftData.unit,
        value: (leftData.value + rightData.value) as Numeric<Unit>
      })
    }

    fail()
  }
}

const subtract: BinaryOperation = {
  operator: '-',

  check: (left, right) => liftOverAtomicFacets(left, right, (left, right) => {
    if (NumberFacet.is(left) && NumberFacet.is(right)) {
      const leftUnit = NumberFacet.detail(left)
      const rightUnit = NumberFacet.detail(right)
      if (leftUnit === rightUnit) {
        return NumberFacet.with(leftUnit).type()
      }
    }

    return undefined
  }),

  compute: (left, right) => {
    if (NumberFacet.has(left) && NumberFacet.has(right)) {
      const leftData = NumberFacet.get(left)
      const rightData = NumberFacet.get(right)
      return Numbers.of({
        unit: leftData.unit,
        value: (leftData.value - rightData.value) as Numeric<Unit>
      })
    }

    fail()
  }
}

const multiply: BinaryOperation = {
  operator: '*',

  check: (left, right) => liftOverAtomicFacets(left, right, (left, right) => {
    if (NumberFacet.is(left) && NumberFacet.is(right)) {
      const leftUnit = NumberFacet.detail(left)
      const rightUnit = NumberFacet.detail(right)
      if (leftUnit == null || rightUnit == null) {
        return NumberFacet.with(leftUnit ?? rightUnit).type()
      }
    }

    if (
      (PatternFacet.is(left) && NumberFacet.with(undefined).is(right)) ||
      (NumberFacet.with(undefined).is(left) && PatternFacet.is(right))
    ) {
      return PatternFacet.type()
    }

    return undefined
  }),

  compute: (left, right) => {
    if (NumberFacet.has(left) && NumberFacet.has(right)) {
      const leftData = NumberFacet.get(left)
      const rightData = NumberFacet.get(right)
      return Numbers.of({
        unit: leftData.unit ?? rightData.unit,
        value: (leftData.value * rightData.value) as Numeric<Unit>
      })
    }

    if (PatternFacet.has(left) && NumberFacet.has(right)) {
      const leftData = PatternFacet.get(left)
      const rightData = NumberFacet.get(right)
      return PatternFacet.type().of(multiplyPattern(leftData, rightData.value))
    }

    if (NumberFacet.has(left) && PatternFacet.has(right)) {
      const leftData = NumberFacet.get(left)
      const rightData = PatternFacet.get(right)
      return PatternFacet.type().of(multiplyPattern(rightData, leftData.value))
    }

    fail()
  }
}

const divide: BinaryOperation = {
  operator: '/',

  check: (left, right) => liftOverAtomicFacets(left, right, (left, right) => {
    if (NumberFacet.is(left) && NumberFacet.is(right)) {
      const leftUnit = NumberFacet.detail(left)
      const rightUnit = NumberFacet.detail(right)

      // equal units cancel out
      if (leftUnit === rightUnit) {
        return NumberFacet.with(undefined).type()
      }

      if (rightUnit == null) {
        return NumberFacet.with(leftUnit).type()
      }
    }

    if (PatternFacet.is(left) && NumberFacet.with(undefined).is(right)) {
      return PatternFacet.type()
    }

    return undefined
  }),

  compute: (left, right) => {
    if (NumberFacet.has(left) && NumberFacet.has(right)) {
      const leftData = NumberFacet.get(left)
      const rightData = NumberFacet.get(right)
      // Equal units cancel out
      const unit = leftData.unit === rightData.unit ? undefined : leftData.unit
      return Numbers.of({
        unit,
        value: (leftData.value / rightData.value) as Numeric<Unit>
      })
    }

    if (PatternFacet.has(left) && NumberFacet.has(right)) {
      const leftData = PatternFacet.get(left)
      const rightData = NumberFacet.get(right)
      return PatternFacet.type().of(multiplyPattern(leftData, 1.0 / rightData.value))
    }

    fail()
  }
}

const equal: BinaryOperation = {
  operator: '==',
  check: (left, right) => {
    return areTypesEqualityComparable(left, right) ? BooleanFacet.type() : undefined
  },
  compute: (left, right) => {
    return BooleanFacet.type().of(areValuesEqual(left, right))
  }
}

const notEqual: BinaryOperation = {
  operator: '!=',
  check: (left, right) => {
    return areTypesEqualityComparable(left, right) ? BooleanFacet.type() : undefined
  },
  compute: (left, right) => {
    return BooleanFacet.type().of(!areValuesEqual(left, right))
  }
}

const greaterThan: BinaryOperation = {
  operator: '>',
  check: (left, right) => {
    return areTypesRelationallyComparable(left, right) ? BooleanFacet.type() : undefined
  },
  compute: (left, right) => {
    return BooleanFacet.type().of(compareValues(left, right) > 0)
  }
}

const lessThan: BinaryOperation = {
  operator: '<',
  check: (left, right) => {
    return areTypesRelationallyComparable(left, right) ? BooleanFacet.type() : undefined
  },
  compute: (left, right) => {
    return BooleanFacet.type().of(compareValues(left, right) < 0)
  }
}

const greaterThanOrEqual: BinaryOperation = {
  operator: '>=',
  check: (left, right) => {
    return areTypesRelationallyComparable(left, right) ? BooleanFacet.type() : undefined
  },
  compute: (left, right) => {
    return BooleanFacet.type().of(compareValues(left, right) >= 0)
  }
}

const lessThanOrEqual: BinaryOperation = {
  operator: '<=',
  check: (left, right) => {
    return areTypesRelationallyComparable(left, right) ? BooleanFacet.type() : undefined
  },
  compute: (left, right) => {
    return BooleanFacet.type().of(compareValues(left, right) <= 0)
  }
}

const logicalAnd: BinaryOperation = {
  operator: 'and',

  check: (left, right) => {
    if (BooleanFacet.is(left) && BooleanFacet.is(right)) {
      return BooleanFacet.type()
    }

    return undefined
  },

  compute: (left, right) => {
    if (BooleanFacet.has(left) && BooleanFacet.has(right)) {
      const leftData = BooleanFacet.get(left)
      const rightData = BooleanFacet.get(right)
      return BooleanFacet.type().of(leftData && rightData)
    }

    fail()
  }
}

const logicalOr: BinaryOperation = {
  operator: 'or',

  check: (left, right) => {
    if (BooleanFacet.is(left) && BooleanFacet.is(right)) {
      return BooleanFacet.type()
    }

    return undefined
  },

  compute: (left, right) => {
    if (BooleanFacet.has(left) && BooleanFacet.has(right)) {
      const leftData = BooleanFacet.get(left)
      const rightData = BooleanFacet.get(right)
      return BooleanFacet.type().of(leftData || rightData)
    }

    fail()
  }
}

export const binaryOperations: Readonly<Record<ast.BinaryOperator, BinaryOperation>> = {
  '+': add,
  '-': subtract,
  '*': multiply,
  '/': divide,
  '==': equal,
  '!=': notEqual,
  '>': greaterThan,
  '<': lessThan,
  '>=': greaterThanOrEqual,
  '<=': lessThanOrEqual,
  and: logicalAnd,
  or: logicalOr
}
