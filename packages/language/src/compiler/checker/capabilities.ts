import type { ast } from '@meyfa/cadence-ast'
import type { Capabilities } from '../../type-system/base/function.ts'
import { CompileError } from '../error.ts'

export const noCapabilities: Capabilities = { mayBlock: false }

export function mergeCapabilities (target: Capabilities, source: Capabilities): Capabilities {
  return {
    mayBlock: target.mayBlock || source.mayBlock
  }
}

export interface CheckedCapabilities {
  readonly errors: readonly CompileError[]
  readonly result?: Capabilities
}

export function checkCapabilities (tokens: readonly ast.Identifier[]): CheckedCapabilities {
  const errors: CompileError[] = []
  const annotations = new Set<string>()

  for (const capability of tokens) {
    if (capability.name !== 'may_block') {
      errors.push(new CompileError(`Unknown capability "${capability.name}"`, capability.range))
      continue
    }

    if (annotations.has(capability.name)) {
      errors.push(new CompileError(`Duplicate capability "${capability.name}"`, capability.range))
      continue
    }

    annotations.add(capability.name)
  }

  if (errors.length > 0) {
    return { errors }
  }

  const result = {
    mayBlock: annotations.has('may_block')
  }

  return { errors, result }
}
