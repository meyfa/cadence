import { ast, combineSourceRanges } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import type { Parser } from '../utilities.ts'
import { combine3, expectLiteral, literal, parser } from '../utilities.ts'
import { parameterList_ } from './fragments/parameter-list.ts'
import { statement_ } from './statement.ts'

export const function_: Parser<ast.Function> = parser(() => p.ab(
  parameterList_,
  combine3(
    literal('{'),
    p.many(statement_),
    expectLiteral('}')
  ),
  ([_lp, parameters, _rp], [_lb, children, _rb]) => {
    return ast.make('Function', combineSourceRanges(_lp, _rb), {
      parameters,
      children
    })
  }
))
