import { ast, combineSourceRanges } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import type { Parser } from '../utilities.ts'
import { expectLiteral, literal, parser } from '../utilities.ts'
import { curveSegment_ } from './curve-segment.ts'
import { interpolation_ } from './fragments/interpolation.ts'

export const curve_: Parser<ast.Curve> = parser(() => p.abc(
  literal('~['),
  p.many(
    p.eitherOr(curveSegment_, interpolation_)
  ),
  expectLiteral(']'),
  (_l, children, _r) => {
    return ast.make('Curve', combineSourceRanges(_l, _r), {
      children
    })
  }
))
