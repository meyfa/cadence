import type { SourceRange } from '@meyfa/cadence-ast'
import type { Lexer, Options, Rules, Token as LeacToken } from 'leac'
import { createLexer } from 'leac'
import { truncateString } from '../result/errors.ts'
import type { Result } from '../result/result.ts'
import { LexError } from './error.ts'
import type { Token } from './types.ts'

const ERROR_CONTEXT_LIMIT = 16

const options: Options = {
  lineNumbers: true
}

function lazy (fn: () => Lexer): Lexer {
  let lexer: Lexer | undefined
  return (str: string, offset?: number) => {
    lexer ??= fn()
    return lexer(str, offset)
  }
}

const stringLexer = createLexer([
  { name: '"', pop: true },
  { name: 'stringEscape', regex: /\\./ },
  { name: 'stringNewline', regex: /\r\n|\r|\n/ },
  { name: 'stringContent', regex: /[^"\\{\r\n]+/ },
  { name: '{', push: lazy(() => interpolationLexer) }
], undefined, options)

const commonRules: Rules = [
  { name: 'space', regex: /[ \t\n\r]+/, discard: true },

  { name: 'comment', regex: /\/\/[^\n]*/, discard: true },

  { name: 'word', regex: /[a-zA-Z_][a-zA-Z_0-9#]*/ },

  { name: 'number', regex: /[0-9]+(\.[0-9]+)?/ },

  { name: '"', push: stringLexer },

  { name: '==' },
  { name: '!=' },
  { name: '<=' },
  { name: '>=' },

  { name: '&' },
  { name: '@' },

  { name: '!' },
  { name: '?' },

  { name: '~[' },
  { name: '[' },
  { name: ']' },
  { name: '(' },
  { name: ')' },
  { name: ',' },

  { name: '=' },
  { name: ':' },

  { name: '+' },
  { name: '-' },
  { name: '*' },
  { name: '/' },

  { name: '<' },
  { name: '>' },

  { name: '.' },

  { name: '|' }
]

const interpolationLexer = createLexer([
  ...commonRules,
  { name: '{', push: lazy((): Lexer => interpolationLexer) },
  { name: '}', pop: true }
], undefined, options)

const mainLexer = createLexer([
  ...commonRules,
  { name: '{' },
  { name: '}' }
], undefined, options)

export type LexResult = Result<Token[], LexError>

export function lex (input: string, filePath?: string): LexResult {
  function getLineAndColumn (offset: number): Pick<SourceRange, 'line' | 'column'> {
    const lines = input.slice(0, offset).split(/(?:\r\n|\r|\n)/)
    const line = lines.length
    const column = (lines.at(-1)?.length ?? 0) + 1
    return { line, column }
  }

  const lexerResult = mainLexer(input)

  const stringNewline = lexerResult.tokens.find((token) => token.name === 'stringNewline')
  if (stringNewline != null) {
    return {
      complete: false,
      error: new LexError('Unexpected newline in string', {
        offset: stringNewline.offset,
        length: stringNewline.text.length,
        filePath,
        ...getLineAndColumn(stringNewline.offset)
      })
    }
  }

  if (!lexerResult.complete) {
    const context = truncateString(input.slice(lexerResult.offset), ERROR_CONTEXT_LIMIT)

    return {
      complete: false,
      error: new LexError(`Unexpected input "${context}"`, {
        offset: lexerResult.offset,
        length: getUtf16CodePointLength(input, lexerResult.offset),
        filePath,
        ...getLineAndColumn(lexerResult.offset)
      })
    }
  }

  return {
    complete: true,
    value: lexerResult.tokens.map((token) => createToken(token, filePath))
  }
}

function createToken (input: LeacToken, filePath?: string): Token {
  return {
    name: input.name,
    text: input.text,
    range: {
      offset: input.offset,
      length: input.len,
      line: input.line,
      column: input.column,
      filePath
    }
  }
}

function getUtf16CodePointLength (input: string, offset: number): number {
  const codePoint = input.codePointAt(offset)
  return codePoint != null && codePoint > 0xFFFF ? 2 : 1
}
