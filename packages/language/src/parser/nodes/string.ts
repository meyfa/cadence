import { ast, combineSourceRanges } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import { parseStringEscape } from '../../index.ts'
import type { Parser } from '../utilities.ts'
import { expectLiteral, literal, parser } from '../utilities.ts'
import { interpolation_ } from './fragments/interpolation.ts'

const stringContent_: Parser<string> = parser(() => p.token((t) => {
  return t.name === 'stringContent' ? t.text : undefined
}))

const stringEscape_: Parser<string> = parser(() => p.token((t) => {
  return t.name === 'stringEscape' ? parseStringEscape(t.text) : undefined
}))

export const string_: Parser<ast.String> = parser(() => p.abc(
  literal('"'),
  p.many(
    p.eitherOr(
      p.eitherOr(
        stringContent_,
        stringEscape_
      ),
      interpolation_
    )
  ),
  expectLiteral('"'),
  (_l, partNodes, _r) => {
    const parts: Array<string | ast.Expression> = []

    for (const node of partNodes) {
      const last = parts.at(-1)
      if (typeof node === 'string' && typeof last === 'string') {
        parts[parts.length - 1] = last + node
        continue
      }

      parts.push(node)
    }

    return ast.make('String', combineSourceRanges(_l, _r), { parts })
  }
))
