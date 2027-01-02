import { ast, combineSourceRanges } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import type { Parser } from '../utilities.ts'
import { parser } from '../utilities.ts'
import { import_ } from './import.ts'
import { expectStatement_ } from './statement.ts'

export const program_: Parser<ast.Program> = parser(() => p.abc(
  p.many(import_),
  p.many(expectStatement_),
  p.end,
  (imports, children) => {
    return ast.make('Program', combineSourceRanges(...imports, ...children), {
      imports,
      children
    })
  }
))
