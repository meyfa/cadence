import { ast, getSourceRange } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import type { Parser } from '../utilities.ts'
import { parser } from '../utilities.ts'

export const number_: Parser<ast.Number> = parser(() => p.token((t) => {
  return t.name === 'number'
    ? ast.make('Number', getSourceRange(t), { value: Number.parseFloat(t.text) })
    : undefined
}))
