import { ast, combineSourceRanges, getSourceRange } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import { ParseError } from '../error.ts'
import type { Parser } from '../utilities.ts'
import { combine2, combine3, expectLiteral, literal, parser } from '../utilities.ts'
import { optionalExpression_, simpleExpression_ } from './expression.ts'

export const curveSegment_: Parser<ast.CurveSegment> = parser(() => p.ab(
  p.token((t) => t.name === 'word' ? t : undefined),
  combine2(
    p.option(
      combine3(
        literal('('),
        p.sepBy(
          optionalExpression_,
          literal(',')
        ),
        expectLiteral(')')
      ),
      undefined
    ),
    p.option(
      combine2(
        literal(':'),
        simpleExpression_
      ),
      undefined
    )
  ),
  (curveTypeToken, [callTail, curveLength]) => {
    if (curveLength == null) {
      throw new ParseError(`Curve segment "${curveTypeToken.text}" is missing a length`, getSourceRange(curveTypeToken))
    }

    const curveType = curveTypeToken.text
    const args = callTail == null ? [] : callTail[1]
    const length = curveLength[1]

    return ast.make('CurveSegment', combineSourceRanges(curveTypeToken, length), {
      curveType,
      arguments: args,
      length
    })
  }
))
