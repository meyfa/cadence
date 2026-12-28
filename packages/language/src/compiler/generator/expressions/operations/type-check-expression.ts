import { ast } from '@meyfa/cadence-ast'
import { BooleanFacet } from '../../../../type-system/base/boolean.ts'
import type { Value } from '../../../../type-system/types.ts'
import type { Scope } from '../../scopes.ts'
import { resolve } from '../index.ts'

export function generateTypeCheckExpression (scope: Scope, expression: ast.TypeCheckExpression): Value {
  const left = resolve(scope, expression.left)
  const right = scope.top.semantic.getCheckedType(expression.right)

  return BooleanFacet.type().of(right.has(left))
}
