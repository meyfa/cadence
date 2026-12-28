import { ast } from '@meyfa/cadence-ast'
import { BooleanFacet } from '../../../../type-system/base/boolean.ts'
import { getPossibleTypeAtoms } from '../../../../type-system/transforms.ts'
import type { Type } from '../../../../type-system/types.ts'
import { CompileError } from '../../../error.ts'
import type { Scope } from '../../scopes.ts'
import { checkType } from '../../type-expressions.ts'
import { checkExpression } from '../index.ts'
import type { Checked } from '../types.ts'

export function checkTypeCheckExpression (scope: Scope, expression: ast.TypeCheckExpression): Checked<Type> {
  const leftCheck = checkExpression(scope, expression.left)
  const rightCheck = checkType(scope, expression.right)

  const errors = [...leftCheck.errors, ...rightCheck.errors]
  const { capabilities } = leftCheck

  const left = leftCheck.result
  const right = rightCheck.result

  if (left == null || right == null) {
    return { errors, capabilities }
  }

  const leftAtoms = getPossibleTypeAtoms(left)
  const matchingLeftAtoms = leftAtoms.filter((leftAtom) => right.is(leftAtom))

  // Catch obvious programmer errors
  if (matchingLeftAtoms.length === leftAtoms.length) {
    errors.push(new CompileError(`This expression is always true: Type ${right.format()} is a supertype of the value type ${left.format()}`, expression.range))
    return { errors, capabilities }
  }

  if (matchingLeftAtoms.length === 0) {
    errors.push(new CompileError(`This expression can never be true: Type ${right.format()} is not a subtype of the value type ${left.format()}`, expression.range))
    return { errors, capabilities }
  }

  const result = BooleanFacet.type()

  return { errors, capabilities, result }
}
