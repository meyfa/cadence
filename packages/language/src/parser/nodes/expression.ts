import { ast, combineSourceRanges, getSourceRange } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import type { Token } from '../../lexer/types.ts'
import { ParseError } from '../error.ts'
import type { Parser } from '../utilities.ts'
import { expect, expectLiteral, keyword, literal, parser } from '../utilities.ts'
import type { ArgumentList } from './fragments/argument-list.ts'
import { argumentList_ } from './fragments/argument-list.ts'
import { identifier_ } from './identifier.ts'
import { type_ } from './type.ts'
import { value_ } from './value.ts'

const primary_: Parser<ast.Expression> = parser(() => p.eitherOr(
  value_,
  p.abc(
    literal('('),
    expression_,
    expectLiteral(')'),
    (_l, v, _r) => ast.make(v.type, combineSourceRanges(_l, _r), {
      ...v
    })
  )
))

// Parse a primary value, a property access, or a call; chained as needed.
export const simpleExpression_: Parser<ast.Expression> = parser(() => p.ab(
  primary_,
  p.many(
    p.eitherOr(
      p.ab(
        literal('.'),
        expect(identifier_, 'property name'),
        (_dot, property) => property
      ),
      argumentList_
    )
  ),
  (object, suffixes) => {
    let currentObject: ast.Expression = object

    const isArgumentList = (suffix: ast.Identifier | ArgumentList): suffix is ArgumentList => {
      return Array.isArray(suffix)
    }

    for (const suffix of suffixes) {
      if (isArgumentList(suffix)) {
        const [, args, _rp] = suffix
        currentObject = ast.make('Call', combineSourceRanges(currentObject, _rp), {
          callee: currentObject,
          arguments: args
        })
        continue
      }

      currentObject = ast.make('PropertyAccess', combineSourceRanges(currentObject, suffix), {
        object: currentObject,
        property: suffix
      })
    }

    return currentObject
  }
))

const unaryExpression_: Parser<ast.Expression> = parser(() => p.eitherOr(
  p.ab(
    p.choice(literal('+'), literal('-'), keyword('not')),
    unaryExpression_,
    (op, operand) => {
      if (!ast.isUnaryOperator(op.text)) {
        throw new ParseError(`Unexpected operator: "${op.text}"`, getSourceRange(op))
      }

      // If it's a numeric literal, fold the unary operator directly
      if (operand.type === 'Number' && (op.text === '+' || op.text === '-')) {
        return ast.make('Number', combineSourceRanges(op, operand), {
          value: op.text === '+' ? operand.value : -operand.value
        })
      }

      return ast.make('UnaryExpression', combineSourceRanges(op, operand), {
        operator: op.text,
        operand
      })
    }
  ),
  simpleExpression_
))

function makeBinaryExpression (
  operatorParser: Parser<Token>,
  operandParser: Parser<ast.Expression>
): Parser<ast.Expression> {
  const mapOperator = p.map(operatorParser, (op) => (left: ast.Expression, right: ast.Expression) => {
    const operator = op.text
    if (!ast.isBinaryOperator(operator)) {
      throw new ParseError(`Unexpected operator: "${operator}"`, getSourceRange(op))
    }
    return ast.make('BinaryExpression', combineSourceRanges(left, right), {
      operator,
      left,
      right
    })
  })

  return parser(() => p.leftAssoc2(operandParser, mapOperator, operandParser))
}

const multiplicativeExpression_ = makeBinaryExpression(
  p.satisfy((t) => t.name === '*' || t.name === '/'),
  unaryExpression_
)

const additiveExpression_ = makeBinaryExpression(
  p.satisfy((t) => t.name === '+' || t.name === '-'),
  multiplicativeExpression_
)

const comparisonExpression_ = makeBinaryExpression(
  p.satisfy((t) => ['==', '!=', '<', '>', '<=', '>='].includes(t.name)),
  additiveExpression_
)

const typeCheckExpression_: Parser<ast.Expression> = parser(() => p.leftAssoc2(
  comparisonExpression_,
  p.map(
    keyword('is'),
    () => (left: ast.Expression, right: ast.Type) => {
      return ast.make('TypeCheckExpression', combineSourceRanges(left, right), {
        left,
        right
      })
    }
  ),
  type_
))

const conjunctionExpression_ = makeBinaryExpression(
  keyword('and'),
  typeCheckExpression_
)

const disjunctionExpression_ = makeBinaryExpression(
  keyword('or'),
  conjunctionExpression_
)

export const optionalExpression_: Parser<ast.Expression> = parser(() => disjunctionExpression_)

export const expression_ = expect(
  optionalExpression_,
  'expression'
)
