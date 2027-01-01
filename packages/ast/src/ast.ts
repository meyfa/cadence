import type { StepValue } from '@meyfa/cadence-core'
import type { Locatable, SourceRange } from './range.ts'

// Abstract Type

export interface ASTNode extends Locatable {
  readonly type: string
}

// Factory

export function make<T extends keyof NodeByType> (
  type: T,
  range: SourceRange,
  props: Omit<NodeByType[T], 'type' | 'range'>
): NodeByType[T] {
  return {
    ...(props as any),

    // must come last to override props
    type,
    range
  } as NodeByType[T]
}

export interface NodeByType {
  Identifier: Identifier

  // Root
  Program: Program
  Import: Import

  // Statements
  SimpleStatement: SimpleStatement
  IfStatement: IfStatement
  ConditionalBranch: ConditionalBranch

  // Value Expressions
  UnaryExpression: UnaryExpression
  BinaryExpression: BinaryExpression
  TypeCheckExpression: TypeCheckExpression
  PropertyAccess: PropertyAccess
  Call: Call
  Argument: Argument
  Parameter: Parameter

  // Type Expressions
  NamedType: NamedType
  FunctionType: FunctionType
  RecordType: RecordType
  RecordTypeProperty: RecordTypeProperty
  BinaryTypeExpression: BinaryTypeExpression

  // Primitive Values
  None: None
  Boolean: Boolean
  Number: Number
  String: String
  Pattern: Pattern
  Step: Step
  Curve: Curve
  CurveSegment: CurveSegment

  // Constructed Values
  Function: Function
  RecordValue: RecordValue
  Mixer: Mixer
  Bus: Bus
  Track: Track
  Part: Part
  Instrument: Instrument
  Voice: Voice
}

export type AnyNode = NodeByType[keyof NodeByType]

export type Value =
  Identifier |
  None |
  Boolean |
  Number |
  String |
  Pattern |
  Curve |
  Function |
  RecordValue |
  Mixer |
  Bus |
  Track |
  Part |
  Instrument |
  Voice

export type Expression =
  Value |
  UnaryExpression |
  BinaryExpression |
  TypeCheckExpression |
  PropertyAccess |
  Call

export interface Identifier extends ASTNode {
  readonly type: 'Identifier'
  readonly name: string
}

// Root

export interface Program extends ASTNode {
  readonly type: 'Program'
  readonly imports: readonly Import[]
  readonly children: readonly Statement[]
}

export interface Import extends ASTNode {
  readonly type: 'Import'
  readonly library: String

  /**
   * The alias to use for the imported library. If undefined, imports all symbols directly.
   */
  readonly alias?: string
}

// Statements

export type Statement = SimpleStatement | CompoundStatement
export type CompoundStatement = IfStatement

export type SimpleStatement = NamedSimpleStatement | UnnamedSimpleStatement

interface NamedSimpleStatement extends ASTNode {
  readonly type: 'SimpleStatement'
  readonly emit: boolean
  readonly expose: boolean
  readonly name: Identifier
  readonly values: readonly [Expression]
}

interface UnnamedSimpleStatement extends ASTNode {
  readonly type: 'SimpleStatement'
  readonly emit: true
  readonly expose: false
  readonly name?: undefined
  readonly values: readonly [Expression, ...Expression[]]
}

export interface IfStatement extends ASTNode {
  readonly type: 'IfStatement'
  readonly branches: readonly [ConditionalBranch, ...readonly ConditionalBranch[]]
  readonly elseBranch?: readonly Statement[]
}

export interface ConditionalBranch extends ASTNode {
  readonly type: 'ConditionalBranch'
  readonly condition: Expression
  readonly children: readonly Statement[]
}

// Value Expressions

export const unaryOperators = [
  '+',
  '-',
  'not'
] as const
export type UnaryOperator = typeof unaryOperators[number]

export const isUnaryOperator = (value: string): value is UnaryOperator => {
  return unaryOperators.includes(value as UnaryOperator)
}

export const binaryOperators = [
  '+',
  '-',
  '*',
  '/',
  '==',
  '!=',
  '>',
  '<',
  '>=',
  '<=',
  'and',
  'or'
] as const
export type BinaryOperator = typeof binaryOperators[number]

export const isBinaryOperator = (value: string): value is BinaryOperator => {
  return binaryOperators.includes(value as BinaryOperator)
}

export interface UnaryExpression extends ASTNode {
  readonly type: 'UnaryExpression'
  readonly operator: UnaryOperator
  readonly operand: Expression
}

export interface BinaryExpression extends ASTNode {
  readonly type: 'BinaryExpression'
  readonly operator: BinaryOperator
  readonly left: Expression
  readonly right: Expression
}

export interface TypeCheckExpression extends ASTNode {
  readonly type: 'TypeCheckExpression'
  readonly left: Expression
  readonly right: Type
}

export interface PropertyAccess extends ASTNode {
  readonly type: 'PropertyAccess'
  readonly object: Expression
  readonly property: Identifier
}

export interface Call extends ASTNode {
  readonly type: 'Call'
  readonly callee: Expression
  readonly arguments: readonly Argument[]
}

export interface Argument extends ASTNode {
  readonly type: 'Argument'
  readonly name?: Identifier
  readonly value: Expression
}

export interface Parameter extends ASTNode {
  readonly type: 'Parameter'
  readonly name: Identifier
  readonly parameterType: Type
  readonly optional: boolean
}

// Type Expressions

export const typeOperators = [
  '+',
  '|'
] as const
export type TypeOperator = typeof typeOperators[number]

export const isTypeOperator = (value: string): value is TypeOperator => {
  return typeOperators.includes(value as TypeOperator)
}

export type Type = NamedType | FunctionType | RecordType | BinaryTypeExpression

export interface NamedType extends ASTNode {
  readonly type: 'NamedType'
  readonly name: Identifier
  readonly generics: readonly Identifier[]
}

export interface FunctionType extends ASTNode {
  readonly type: 'FunctionType'
  readonly parameters: readonly Parameter[]
  readonly returnType: Type
  readonly capabilities: readonly Identifier[]
}

export interface RecordType extends ASTNode {
  readonly type: 'RecordType'
  readonly properties: readonly RecordTypeProperty[]
}

export interface RecordTypeProperty extends ASTNode {
  readonly type: 'RecordTypeProperty'
  readonly name: Identifier
  readonly propertyType: Type
}

export interface BinaryTypeExpression extends ASTNode {
  readonly type: 'BinaryTypeExpression'
  readonly operator: TypeOperator
  readonly left: Type
  readonly right: Type
}

// Primitive Values

export interface None extends ASTNode {
  readonly type: 'None'
}

export interface Boolean extends ASTNode {
  readonly type: 'Boolean'
  readonly value: boolean
}

export interface Number extends ASTNode {
  readonly type: 'Number'
  readonly value: number
}

export interface String extends ASTNode {
  readonly type: 'String'
  readonly parts: ReadonlyArray<string | Expression>
}

export interface Pattern extends ASTNode {
  readonly type: 'Pattern'
  readonly mode: 'serial' | 'parallel'
  readonly children: ReadonlyArray<Step | Expression>
}

export interface Step extends ASTNode {
  readonly type: 'Step'
  readonly value: StepValue
  readonly length?: Expression
  readonly arguments: readonly Argument[]
}

export interface Curve extends ASTNode {
  readonly type: 'Curve'
  readonly children: ReadonlyArray<CurveSegment | Expression>
}

export interface CurveSegment extends ASTNode {
  readonly type: 'CurveSegment'
  readonly curveType: string
  readonly arguments: readonly Expression[]
  readonly length: Expression
}

// Constructed Values

export interface Function extends ASTNode {
  readonly type: 'Function'
  readonly parameters: readonly Parameter[]
  readonly children: readonly Statement[]
}

export interface RecordValue extends ASTNode {
  readonly type: 'RecordValue'
  readonly children: readonly Statement[]
}

export interface Mixer extends ASTNode {
  readonly type: 'Mixer'
  readonly arguments: readonly Argument[]
  readonly children: readonly Statement[]
}

export interface Bus extends ASTNode {
  readonly type: 'Bus'
  readonly arguments: readonly Argument[]
  readonly children: readonly Statement[]
}

export interface Track extends ASTNode {
  readonly type: 'Track'
  readonly arguments: readonly Argument[]
  readonly children: readonly Statement[]
}

export interface Part extends ASTNode {
  readonly type: 'Part'
  readonly arguments: readonly Argument[]
  readonly children: readonly Statement[]
}

export interface Instrument extends ASTNode {
  readonly type: 'Instrument'
  readonly arguments: readonly Argument[]
  readonly children: readonly Statement[]
}

export interface Voice extends ASTNode {
  readonly type: 'Voice'
  readonly children: readonly Statement[]
  readonly bindings: {
    readonly note?: Identifier
  }
}
