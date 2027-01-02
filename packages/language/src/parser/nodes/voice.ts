import { ast, combineSourceRanges } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import type { Parser } from '../utilities.ts'
import { combine3, expectLiteral, keyword, literal, parser } from '../utilities.ts'
import { identifier_ } from './identifier.ts'
import { statement_ } from './statement.ts'

export const voice_: Parser<ast.Voice> = parser(() => p.abc(
  keyword('voice'),
  p.option(identifier_, undefined),
  combine3(
    literal('{'),
    p.many(statement_),
    expectLiteral('}')
  ),
  (_voice, note, [_lp, children, _rp]) => {
    return ast.make('Voice', combineSourceRanges(_voice, _rp), {
      children,
      bindings: {
        note
      }
    })
  }
))
