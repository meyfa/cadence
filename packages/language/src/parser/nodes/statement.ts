import { ast, combineSourceRanges, getSourceRange } from '@meyfa/cadence-ast'
import * as p from 'peberminta'
import { getErrorContext, ParseError } from '../error.ts'
import type { Parser } from '../utilities.ts'
import { combine2, combine3, expectLiteral, keyword, literal, parser } from '../utilities.ts'
import { expression_, optionalExpression_ } from './expression.ts'
import { identifier_ } from './identifier.ts'

const plainAssignment_: Parser<ast.Statement> = parser(() => p.ab(
  p.option(literal('@'), undefined),
  combine3(
    identifier_,
    literal('='),
    expression_
  ),
  (expose, [key, _eq, value]) => {
    return ast.make('SimpleStatement', combineSourceRanges(expose ?? key, value), {
      emit: false,
      expose: expose != null,
      name: key,
      values: [value]
    })
  }
))

const plainEmission_: Parser<ast.Statement> = parser(() => p.abc(
  literal('&'),
  expression_,
  p.many(
    combine2(
      literal(','),
      expression_
    )
  ),
  (_amp, firstValue, rest) => {
    const restValues = rest.map(([, value]) => value)
    const lastValue = restValues.at(-1) ?? firstValue

    return ast.make('SimpleStatement', combineSourceRanges(_amp, lastValue), {
      emit: true,
      expose: false,
      values: [firstValue, ...restValues]
    })
  }
))

const emissionAssignment_: Parser<ast.Statement> = parser(() => p.abc(
  literal('&'),
  p.option(literal('@'), undefined),
  combine3(
    identifier_,
    literal('='),
    expression_
  ),
  (_amp, expose, [key, _eq, value]) => {
    return ast.make('SimpleStatement', combineSourceRanges(_amp, value), {
      emit: true,
      expose: expose != null,
      name: key,
      values: [value]
    })
  }
))

const simpleStatement_: Parser<ast.Statement> = p.choice(
  plainAssignment_,
  emissionAssignment_,
  plainEmission_
)

const conditionalBranch_: Parser<ast.ConditionalBranch> = parser(() => p.ab(
  optionalExpression_,
  combine3(
    literal('{'),
    p.many(statement_),
    expectLiteral('}')
  ),
  (condition, [_lb, children, _rb]) => {
    return ast.make('ConditionalBranch', combineSourceRanges(condition, _rb), {
      condition,
      children
    })
  }
))

const ifStatement_: Parser<ast.IfStatement> = parser(() => p.abc(
  keyword('if'),
  p.sepBy1(conditionalBranch_, literal(',')),
  p.option(
    combine3(
      literal(','),
      keyword('else'),
      combine3(
        literal('{'),
        p.many(statement_),
        expectLiteral('}')
      )
    ),
    undefined
  ),
  (_if, branches, elseClause) => {
    const elseBranch = elseClause?.[2][1]

    // The final token or AST node, such that the combined source range covers the entire statement.
    const lastItem = elseClause?.[2][2] ?? branches.at(-1) ?? _if

    return ast.make('IfStatement', combineSourceRanges(_if, lastItem), {
      branches,
      elseBranch
    })
  }
))

export const statement_: Parser<ast.Statement> = parser(() => p.choice(
  simpleStatement_,
  ifStatement_
))

export const expectStatement_: Parser<ast.Statement> = parser(() => p.eitherOr(
  statement_,
  p.map(p.any, (token) => {
    const context = getErrorContext(token)
    throw new ParseError(`Unexpected statement beginning with "${context}"`, getSourceRange(token))
  })
))
