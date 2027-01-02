import type { SourceRange } from '@meyfa/cadence-ast'
import { ast, combineSourceRanges } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import type { Keyword } from '../keywords.ts'
import type { Parser } from '../utilities.ts'
import { combine3, expectLiteral, keyword, parser } from '../utilities.ts'
import { argumentList_ } from './fragments/argument-list.ts'
import { statement_ } from './statement.ts'

interface BuilderFields {
  readonly arguments: readonly ast.Argument[]
  readonly children: readonly ast.Statement[]
}

function makeBuilder<TNode extends ast.ASTNode> (
  name: Keyword,
  create: (range: SourceRange, fields: BuilderFields) => TNode
): Parser<TNode> {
  return parser(() => p.abc(
    keyword(name),
    p.option(argumentList_, undefined),
    combine3(
      expectLiteral('{'),
      p.many(statement_),
      expectLiteral('}')
    ),
    (_keyword, callChain, [_lb, children, _rb]) => {
      const args = callChain == null ? [] : callChain[1]
      return create(combineSourceRanges(_keyword, _rb), {
        arguments: args,
        children
      })
    }
  ))
}

export const mixer_ = makeBuilder('mixer', (range, fields) => ast.make('Mixer', range, fields))
export const bus_ = makeBuilder('bus', (range, fields) => ast.make('Bus', range, fields))
export const track_ = makeBuilder('track', (range, fields) => ast.make('Track', range, fields))
export const part_ = makeBuilder('part', (range, fields) => ast.make('Part', range, fields))
export const instrument_ = makeBuilder('instrument', (range, fields) => ast.make('Instrument', range, fields))
