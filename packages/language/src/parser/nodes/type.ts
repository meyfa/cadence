import { ast, combineSourceRanges, getSourceRange } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import { ParseError } from '../../index.ts'
import type { Token } from '../../lexer/types.ts'
import type { Parser } from '../utilities.ts'
import { combine2, expectLiteral, literal, parser } from '../utilities.ts'
import { parameterList_ } from './fragments/parameter-list.ts'
import { identifier_ } from './identifier.ts'

const namedType_: Parser<ast.NamedType> = parser(() => p.ab(
  // Do not use identifier_ as it excludes keywords, but keywords are valid type names (e.g. "effect" and "instrument")
  p.token((t) => {
    return t.name === 'word' ? ast.make('Identifier', getSourceRange(t), { name: t.text }) : undefined
  }),
  p.many(
    p.right(literal('.'), identifier_)
  ),
  (name, generics) => {
    return ast.make('NamedType', combineSourceRanges(name, ...generics), {
      name,
      generics
    })
  }
))

const functionType_: Parser<ast.FunctionType> = parser(() => p.abc(
  parameterList_,
  combine2(
    literal(':'),
    atomicType_
  ),
  p.many(
    combine2(literal('!'), identifier_)
  ),
  ([_lp, parameters, _rp], [_colon, returnType], capabilitiesTokens) => {
    const lastToken = capabilitiesTokens.at(-1)?.at(-1) ?? returnType

    const capabilities = capabilitiesTokens.map(([, identifier]) => identifier)

    return ast.make('FunctionType', combineSourceRanges(_lp, lastToken), {
      parameters,
      returnType,
      capabilities
    })
  }
))

const recordTypeProperty_: Parser<ast.RecordTypeProperty> = parser(() => p.abc(
  identifier_,
  literal(':'),
  type_,
  (name, _colon, propertyType) => {
    return ast.make('RecordTypeProperty', combineSourceRanges(name, propertyType), {
      name,
      propertyType
    })
  }
))

const recordType_: Parser<ast.RecordType> = parser(() => p.abc(
  literal('{'),
  p.sepBy(recordTypeProperty_, literal(',')),
  expectLiteral('}'),
  (_l, properties, _r) => {
    return ast.make('RecordType', combineSourceRanges(_l, _r), {
      properties
    })
  }
))

const atomicType_: Parser<ast.Type> = parser(() => p.choice<Token, unknown, ast.Type>(
  namedType_,
  functionType_,
  recordType_,
  p.abc(
    literal('('),
    type_,
    literal(')'),
    (_l, type, _r) => {
      return ast.make(type.type, combineSourceRanges(_l, _r), {
        ...type
      })
    }
  )
))

function makeBinaryTypeExpression (
  operatorParser: Parser<Token>,
  operandParser: Parser<ast.Type>
): Parser<ast.Type> {
  const mapOperator = p.map(operatorParser, (op) => (left: ast.Type, right: ast.Type) => {
    const operator = op.text
    if (!ast.isTypeOperator(operator)) {
      throw new ParseError(`Unexpected operator: "${operator}"`, getSourceRange(op))
    }
    return ast.make('BinaryTypeExpression', combineSourceRanges(left, right), {
      operator,
      left,
      right
    })
  })

  return parser(() => p.leftAssoc2(operandParser, mapOperator, operandParser))
}

const combinedType_ = makeBinaryTypeExpression(
  literal('+'),
  atomicType_
)

const unionType_ = makeBinaryTypeExpression(
  literal('|'),
  combinedType_
)

export const type_ = unionType_
