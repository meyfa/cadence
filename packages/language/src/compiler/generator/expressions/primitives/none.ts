import { ast } from '@meyfa/cadence-ast'
import { makeNoneType } from '../../../../type-system/factory.ts'
import type { Value } from '../../../../type-system/types.ts'
import type { Scope } from '../../scopes.ts'

export function generateNone (scope: Scope, expression: ast.None): Value {
  return makeNoneType().of()
}
