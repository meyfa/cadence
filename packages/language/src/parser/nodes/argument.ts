import { ast, combineSourceRanges, getSourceRange } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import type { Parser } from '../utilities.ts'
import { literal, parser } from '../utilities.ts'
import { expression_, optionalExpression_ } from './expression.ts'
import { identifier_ } from './identifier.ts'

export const argument_: Parser<ast.Argument> = parser(() => p.eitherOr(
  p.abc(
    identifier_,
    literal(':'),
    expression_,
    (name, _colon, value) => {
      return ast.make('Argument', combineSourceRanges(name, value), {
        name,
        value
      })
    }
  ),
  p.map(optionalExpression_, (value) => {
    return ast.make('Argument', getSourceRange(value), {
      value
    })
  })
))
