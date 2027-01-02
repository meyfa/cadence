import { ast, combineSourceRanges } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import type { Parser } from '../utilities.ts'
import { combine2, literal, parser } from '../utilities.ts'
import { identifier_ } from './identifier.ts'
import { type_ } from './type.ts'

export const parameter_: Parser<ast.Parameter> = parser(() => p.abc(
  combine2(
    identifier_,
    p.option(literal('?'), undefined)
  ),
  literal(':'),
  type_,
  ([name, _opt], _colon, parameterType) => {
    const optional = _opt != null
    return ast.make('Parameter', combineSourceRanges(name, parameterType), {
      name,
      parameterType,
      optional
    })
  }
))
