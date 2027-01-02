import type { SourceRange } from '@meyfa/cadence-ast'
import { ast, combineSourceRanges, getSourceRange, sliceSourceRange } from '@meyfa/cadence-ast'
import { isStepValue } from '@meyfa/cadence-core'
import * as p from 'peberminta'
import { ParseError } from '../error.ts'
import type { Parser } from '../utilities.ts'
import { combine2, expectLiteral, literal, parser } from '../utilities.ts'
import { simpleExpression_ } from './expression.ts'
import { argumentList_ } from './fragments/argument-list.ts'
import { interpolation_ } from './fragments/interpolation.ts'

function splitStepsFromWordToken (text: string, tokenRange: SourceRange): readonly ast.Step[] {
  const steps: ast.Step[] = []
  let offset = 0

  while (offset < text.length) {
    const match = /^(?:x|[a-gA-G][#b]?(?:[0-9]|10))/.exec(text.slice(offset))

    const stepValue = match?.[0] ?? text[offset]
    const stepRange = sliceSourceRange(tokenRange, offset, stepValue.length)

    if (!isStepValue(stepValue)) {
      throw new ParseError(`Invalid step value in pattern: "${stepValue}"`, stepRange)
    }

    steps.push(ast.make('Step', stepRange, { value: stepValue, arguments: [] }))
    offset += stepValue.length
  }

  return steps
}

// The lexer is unable to distinguish e.g. 'xx' (two step tokens) from 'xx' (one word token).
// Therefore, we have to split step tokens out of word tokens here.
const steps_: Parser<readonly ast.Step[]> = parser(() => p.abc(
  p.token((t) => {
    const tokenRange = getSourceRange(t)
    if (t.name === '-') {
      return [
        ast.make('Step', tokenRange, { value: t.name, arguments: [] })
      ]
    }
    if (t.name === 'word') {
      return splitStepsFromWordToken(t.text, tokenRange)
    }
    return undefined
  }),
  p.option(argumentList_, undefined),
  p.option(
    combine2(
      literal(':'),
      // Require parantheses around complex length expressions
      simpleExpression_
    ),
    undefined
  ),
  (steps, callTail, stepLength) => {
    // By construction, the length only applies to the last step
    const lastStep = steps.at(-1)
    if (lastStep == null) {
      return steps
    }

    const length = stepLength?.[1]

    if (callTail == null) {
      if (length == null) {
        return steps
      }

      return [
        ...steps.slice(0, -1),
        ast.make('Step', combineSourceRanges(lastStep, length), {
          value: lastStep.value,
          length,
          arguments: []
        })
      ]
    }

    const [, args, _rp] = callTail

    if (args.length === 0) {
      throw new ParseError('Step arguments cannot be empty', combineSourceRanges(_rp, _rp))
    }

    if (length == null) {
      return [
        ...steps.slice(0, -1),
        ast.make('Step', combineSourceRanges(lastStep, _rp), {
          value: lastStep.value,
          arguments: args
        })
      ]
    }

    return [
      ...steps.slice(0, -1),
      ast.make('Step', combineSourceRanges(lastStep, length), {
        value: lastStep.value,
        length,
        arguments: args
      })
    ]
  }
))

const patternChildren_: Parser<ReadonlyArray<ast.Step | ast.Expression>> = parser(() => p.map(
  p.many(
    p.eitherOr(
      steps_,
      p.eitherOr(
        p.eitherOr(
          serialPattern_,
          parallelPattern_
        ),
        interpolation_
      )
    )
  ),
  (children) => children.flat()
))

const serialPattern_: Parser<ast.Pattern> = parser(() => p.abc(
  literal('['),
  patternChildren_,
  expectLiteral(']'),
  (_l, children, _r) => {
    return ast.make('Pattern', combineSourceRanges(_l, _r), {
      mode: 'serial',
      children
    })
  }
))

const parallelPattern_: Parser<ast.Pattern> = parser(() => p.abc(
  literal('<'),
  p.filter(patternChildren_, (children) => children.length > 0),
  expectLiteral('>'),
  (_l, children, _r) => {
    return ast.make('Pattern', combineSourceRanges(_l, _r), {
      mode: 'parallel',
      children
    })
  }
))

export const pattern_ = serialPattern_
