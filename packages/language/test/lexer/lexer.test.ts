import { createFixtureTests, fromLineComment } from '@meyfa/cadence-snapshot-testing'
import assert from 'node:assert'
import { describe, it } from 'node:test'
import type { LexError } from '../../src/lexer/error.ts'
import type { LexResult } from '../../src/lexer/lexer.ts'
import { lex } from '../../src/lexer/lexer.ts'
import type { Token } from '../../src/lexer/types.ts'
import type { Result } from '../../src/result/result.ts'

type LexResultWithoutMeta = Result<ReadonlyArray<Omit<Token, 'range'>>, LexError>

/**
 * Helper function to strip metadata such as the source range from tokens for easier comparison in tests.
 */
function stripTokenMeta (result: LexResult): LexResultWithoutMeta {
  // Testing that the lexer library produces correct ranges is out of scope.

  if (!result.complete) {
    return result
  }

  return {
    complete: true,
    value: result.value.map(({ name, text }) => ({ name, text }))
  }
}

describe('lexer/lexer.ts', async () => {
  describe('fixtures', async () => {
    await createFixtureTests({
      directory: new URL('../../fixtures/lexer/', import.meta.url),
      inputFileSuffix: '.cadence',
      outputFileSuffix: '.json',
      compute: (fixture) => {
        const result = lex(fixture.source, fixture.name)
        return stripTokenMeta(result)
      },
      serialization: {
        shouldCollapse: (key, value) => {
          // Serialize each token to a single line to make the output more readable.
          return typeof value === 'object' && value !== null && Object.hasOwn(value, 'name') && Object.hasOwn(value, 'text')
        }
      },
      instructionExtractor: fromLineComment
    })
  })

  it('should accept empty input', () => {
    const result = lex('')
    assert.deepStrictEqual(stripTokenMeta(result), { complete: true, value: [] })
  })

  it('should handle invalid input', () => {
    const result = lex('foo = 42 $', 'track.cadence')
    assert.strictEqual(result.complete, false)
    assert.strictEqual(result.error.name, 'LexError')
    assert.strictEqual(result.error.message, 'Unexpected input "$"')
    assert.deepStrictEqual(result.error.range, { offset: 9, length: 1, line: 1, column: 10, filePath: 'track.cadence' })
    assert.strictEqual(result.error.range.filePath, 'track.cadence')
  })

  it('should fail to lex strings with LF and/or CR characters', () => {
    const lf = lex('"hello\nworld"')
    assert.strictEqual(lf.complete, false)
    assert.strictEqual(lf.error.name, 'LexError')
    assert.strictEqual(lf.error.message, 'Unexpected newline in string')
    assert.deepStrictEqual(lf.error.range, { offset: 6, length: 1, line: 1, column: 7, filePath: undefined })

    const cr = lex('"hello\rworld"')
    assert.strictEqual(cr.complete, false)
    assert.strictEqual(cr.error.name, 'LexError')
    assert.strictEqual(cr.error.message, 'Unexpected newline in string')
    assert.deepStrictEqual(cr.error.range, { offset: 6, length: 1, line: 1, column: 7, filePath: undefined })

    const crlf = lex('"hello\r\nworld"')
    assert.strictEqual(crlf.complete, false)
    assert.strictEqual(crlf.error.name, 'LexError')
    assert.strictEqual(crlf.error.message, 'Unexpected newline in string')
    assert.deepStrictEqual(crlf.error.range, { offset: 6, length: 2, line: 1, column: 7, filePath: undefined })
  })

  it('should fail to lex unicode whitespace characters', () => {
    const emSpace = '\u2003'
    const result = lex(emSpace)
    assert.strictEqual(result.complete, false)
    assert.strictEqual(result.error.name, 'LexError')
    assert.strictEqual(result.error.message, `Unexpected input "${emSpace}"`)
    assert.deepStrictEqual(result.error.range, { offset: 0, length: 1, line: 1, column: 1, filePath: undefined })
  })

  it('should fail to lex unicode dot characters', () => {
    const oneDotLeader = '\u2024'
    const result = lex(`1${oneDotLeader}2`)
    assert.strictEqual(result.complete, false)
    assert.strictEqual(result.error.name, 'LexError')
    assert.strictEqual(result.error.message, `Unexpected input "${oneDotLeader}2"`)
    assert.deepStrictEqual(result.error.range, { offset: 1, length: 1, line: 1, column: 2, filePath: undefined })
  })

  it('should fail to lex unicode quote characters', () => {
    const leftDoubleQuote = '\u201C'
    const result = lex(`${leftDoubleQuote}hello${leftDoubleQuote}`)
    assert.strictEqual(result.complete, false)
    assert.strictEqual(result.error.name, 'LexError')
    assert.strictEqual(result.error.message, `Unexpected input "${leftDoubleQuote}hello${leftDoubleQuote}"`)
    assert.deepStrictEqual(result.error.range, { offset: 0, length: 1, line: 1, column: 1, filePath: undefined })
  })

  it('should fail to lex unicode characters in identifiers', () => {
    for (const char of ['é', 'λ', '漢', '\u0301']) {
      const result = lex(`foo${char}bar`)
      assert.strictEqual(result.complete, false)
      assert.strictEqual(result.error.name, 'LexError')
      assert.strictEqual(result.error.message, `Unexpected input "${char}bar"`)
      assert.deepStrictEqual(result.error.range, { offset: 3, length: 1, line: 1, column: 4, filePath: undefined })
    }
  })

  it('should report the full length of astral unicode characters', () => {
    const emoji = '😀'
    assert.strictEqual(emoji.length, 2) // UTF-16 surrogate pair
    const result = lex(`foo${emoji}bar`)
    assert.strictEqual(result.complete, false)
    assert.strictEqual(result.error.name, 'LexError')
    assert.strictEqual(result.error.message, `Unexpected input "${emoji}bar"`)
    assert.deepStrictEqual(result.error.range, { offset: 3, length: 2, line: 1, column: 4, filePath: undefined })
  })

  it('should annotate tokens with the source file path', () => {
    const result = lex('foo = 42', 'track.cadence')
    assert.strictEqual(result.complete, true)
    assert.strictEqual((result.value[0] as any)?.range.filePath, 'track.cadence')
  })
})
