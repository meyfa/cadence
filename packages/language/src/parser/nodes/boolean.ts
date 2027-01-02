import { ast, getSourceRange } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import type { Parser } from '../utilities.ts'
import { parser } from '../utilities.ts'

export const boolean_: Parser<ast.Boolean> = parser(() => p.token((t) => {
  return t.name === 'word' && (t.text === 'true' || t.text === 'false')
    ? ast.make('Boolean', getSourceRange(t), { value: t.text === 'true' })
    : undefined
}))
