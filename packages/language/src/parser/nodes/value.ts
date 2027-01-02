import { ast } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import type { Token } from '../../lexer/types.ts'
import type { Parser } from '../utilities.ts'
import { parser } from '../utilities.ts'
import { boolean_ } from './boolean.ts'
import { bus_, instrument_, mixer_, part_, track_ } from './builders.ts'
import { curve_ } from './curve.ts'
import { function_ } from './function.ts'
import { identifier_ } from './identifier.ts'
import { none_ } from './none.ts'
import { number_ } from './number.ts'
import { pattern_ } from './pattern.ts'
import { record_ } from './record.ts'
import { string_ } from './string.ts'
import { voice_ } from './voice.ts'

export const value_: Parser<ast.Value> = parser(() => p.choice<Token, unknown, ast.Value>(
  identifier_,
  none_,
  boolean_,
  number_,
  string_,
  pattern_,
  curve_,
  function_,
  record_,
  mixer_,
  bus_,
  track_,
  part_,
  instrument_,
  voice_
))
