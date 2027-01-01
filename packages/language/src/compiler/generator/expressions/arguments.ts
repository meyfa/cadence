import { ast } from '@meyfa/cadence-ast'
import { isNoneValue } from '../../../type-system/guards.ts'
import type { InferSchema, Schema } from '../../../type-system/schema.ts'
import type { Value } from '../../../type-system/types.ts'
import { assert, nonNull } from '../../assert.ts'
import { resolve } from './index.ts'
import type { Scope } from '../scopes.ts'

export function resolveArgumentList<S extends Schema> (scope: Scope, args: readonly ast.Argument[], schema: S): InferSchema<S> {
  const entries: Array<[string, Value]> = []
  let positionalCount = 0

  // positionals
  for (const arg of args) {
    if (arg.name != null) {
      break
    }

    const spec = nonNull(schema.items.at(positionalCount))
    appendArgument(entries, spec.name, spec.required, resolve(scope, arg.value))
    ++positionalCount
  }

  // named
  for (let i = positionalCount; i < args.length; ++i) {
    const arg = args[i]
    assert(arg.name != null && schema.byName.has(arg.name.name))
    const spec = nonNull(schema.byName.get(arg.name.name))
    appendArgument(entries, spec.name, spec.required, resolve(scope, arg.value))
  }

  return Object.fromEntries(entries) as InferSchema<S>
}

function appendArgument (entries: Array<[string, Value]>, name: string, required: boolean, value: Value): void {
  if (required || !isNoneValue(value)) {
    entries.push([name, value])
  }
}
