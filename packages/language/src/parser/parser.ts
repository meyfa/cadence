import { ast } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import type { Token } from '../lexer/types.ts'
import type { Result } from '../result/result.ts'
import { ParseError } from './error.ts'
import { program_ } from './nodes/program.ts'

export type ParseResult = Result<ast.Program, ParseError>

export function parse (tokens: Token[]): ParseResult {
  let value: ast.Program | undefined
  try {
    value = p.tryParse(program_, tokens, {})
  } catch (error) {
    if (error instanceof ParseError) {
      return { complete: false, error }
    }

    throw error
  }

  if (value == null) {
    return {
      complete: false,
      error: new ParseError('Parsing failed for unknown reason')
    }
  }

  return { complete: true, value }
}
