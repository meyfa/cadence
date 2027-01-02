import { ast, getSourceRange } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import { isKeyword } from '../keywords.ts'
import type { Parser } from '../utilities.ts'
import { parser } from '../utilities.ts'

export const identifier_: Parser<ast.Identifier> = parser(() => p.token((t) => {
  return t.name === 'word' && !isKeyword(t.text)
    ? ast.make('Identifier', getSourceRange(t), { name: t.text })
    : undefined
}))
