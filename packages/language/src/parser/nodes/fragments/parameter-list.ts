import { ast } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import type { Token } from '../../../lexer/types.ts'
import type { Parser } from '../../utilities.ts'
import { combine3, literal, parser } from '../../utilities.ts'
import { parameter_ } from '../parameter.ts'

export type ParameterList = readonly [Token, readonly ast.Parameter[], Token]

export const parameterList_: Parser<ParameterList> = parser(() => combine3(
  literal('('),
  p.sepBy(parameter_, literal(',')),
  literal(')')
))
