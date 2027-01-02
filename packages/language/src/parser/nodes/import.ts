import { ast, combineSourceRanges } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import type { Parser } from '../utilities.ts'
import { combine2, expect, keyword, literal, parser } from '../utilities.ts'
import { identifier_ } from './identifier.ts'
import { string_ } from './string.ts'

export const import_: Parser<ast.Import> = parser(() => p.ab(
  combine2(
    keyword('use'),
    expect(string_, 'module name')
  ),
  combine2(
    expect(keyword('as'), 'keyword "as"'),
    expect(
      p.eitherOr(identifier_, literal('*')),
      'alias identifier or "*"'
    )
  ),
  ([_use, libraryToken], [_as, aliasToken]) => {
    const range = combineSourceRanges(_use, aliasToken)
    if (aliasToken.name === '*') {
      return ast.make('Import', range, {
        library: libraryToken
      })
    }

    return ast.make('Import', range, {
      library: libraryToken,
      alias: (aliasToken as ast.Identifier).name
    })
  }
))
