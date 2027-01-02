import { ast, combineSourceRanges } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import type { Parser } from '../utilities.ts'
import { expectLiteral, literal, parser } from '../utilities.ts'
import { statement_ } from './statement.ts'

export const record_: Parser<ast.RecordValue> = parser(() => p.abc(
  literal('{'),
  p.many(statement_),
  expectLiteral('}'),
  (_l, children, _r) => {
    return ast.make('RecordValue', combineSourceRanges(_l, _r), {
      children
    })
  }
))
