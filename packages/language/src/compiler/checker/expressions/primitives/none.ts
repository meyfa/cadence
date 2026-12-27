import { ast } from '@meyfa/cadence-ast'
import { makeNoneType } from '../../../../type-system/factory.ts'
import type { Type } from '../../../../type-system/types.ts'
import { noCapabilities } from '../../capabilities.ts'
import type { Scope } from '../../scopes.ts'
import type { Checked } from '../types.ts'

export function checkNone (scope: Scope, expression: ast.None): Checked<Type> {
  return { errors: [], capabilities: noCapabilities, result: makeNoneType() }
}
