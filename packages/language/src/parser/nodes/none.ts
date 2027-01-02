import { ast, getSourceRange } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import type { Parser } from '../utilities.ts'
import { parser } from '../utilities.ts'

export const none_: Parser<ast.None> = parser(() => p.token((t) => {
  return t.name === 'word' && t.text === 'none'
    ? ast.make('None', getSourceRange(t), {})
    : undefined
}))
