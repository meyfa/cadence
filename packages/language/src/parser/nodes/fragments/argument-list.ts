import { ast } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import type { Token } from '../../../lexer/types.ts'
import type { Parser } from '../../utilities.ts'
import { combine3, literal, parser } from '../../utilities.ts'
import { argument_ } from '../argument.ts'

export type ArgumentList = readonly [Token, readonly ast.Argument[], Token]

export const argumentList_: Parser<ArgumentList> = parser(() => combine3(
  literal('('),
  p.sepBy(argument_, literal(',')),
  literal(')')
))
