import { ast, combineSourceRanges } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import type { Parser } from '../../utilities.ts'
import { expectLiteral, literal, parser } from '../../utilities.ts'
import { expression_ } from '../expression.ts'

export const interpolation_: Parser<ast.Expression> = parser(() => p.abc(
  literal('{'),
  expression_,
  expectLiteral('}'),
  (_l, expr, _r) => {
    return ast.make(expr.type, combineSourceRanges(_l, _r), {
      ...expr
    })
  }
))
