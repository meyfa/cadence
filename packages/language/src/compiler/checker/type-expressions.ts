import type { ast, SourceRange } from '@meyfa/cadence-ast'
import { FunctionFacet } from '../../type-system/base/function.ts'
import { RecordFacet } from '../../type-system/base/record.ts'
import { makeNoneType } from '../../type-system/factory.ts'
import { computeTypeUnion, getPossibleTypeAtoms } from '../../type-system/transforms.ts'
import type { AtomicType, Type } from '../../type-system/types.ts'
import { CompileError } from '../error.ts'
import { checkParameters } from './parameters.ts'
import type { Scope } from './scopes.ts'
import { getFacet } from './type-facets.ts'

export interface CheckedType {
  readonly errors: readonly CompileError[]
  readonly result?: Type
}

export function checkType (scope: Scope, expression: ast.Type): CheckedType {
  const errors: CompileError[] = []

  const typesCheck = checkTypes(scope, expression)
  errors.push(...typesCheck.errors)
  if (typesCheck.errors.length > 0) {
    return { errors }
  }

  if (typesCheck.types.length === 0) {
    errors.push(new CompileError('Cannot combine zero types', expression.range))
    return { errors }
  }

  let result = typesCheck.types[0].type

  for (const { type, range } of typesCheck.types.slice(1)) {
    const merge = mergeCombinedTypes(result, type)
    if (merge.result == null) {
      errors.push(new CompileError(`Type conflict: ${result.format()} + ${type.format()}`, range))
      continue
    }

    if (merge.conflict) {
      errors.push(new CompileError(`Type conflict: ${result.format()} + ${type.format()}`, range))
    }

    result = merge.result
  }

  scope.top.semantic.types.set(expression, result)

  return { errors, result }
}

interface CheckedTypes {
  readonly errors: readonly CompileError[]
  readonly types: readonly TypeWithRange[]
}

interface TypeWithRange {
  readonly type: Type
  readonly range: SourceRange
}

interface CombinedTypesMerge {
  readonly result?: Type
  readonly conflict: boolean
}

function mergeCombinedTypes (left: Type, right: Type): CombinedTypesMerge {
  const mergedTypes: AtomicType[] = []
  let conflict = false

  for (const leftAtom of getPossibleTypeAtoms(left)) {
    for (const rightAtom of getPossibleTypeAtoms(right)) {
      const merged = leftAtom.merge(rightAtom)
      if (merged == null) {
        conflict = true
        continue
      }
      mergedTypes.push(merged)
    }
  }

  return {
    result: mergedTypes.length === 0 ? undefined : computeTypeUnion(mergedTypes),
    conflict
  }
}

function checkTypes (scope: Scope, expression: ast.Type): CheckedTypes {
  switch (expression.type) {
    case 'NamedType':
      return checkNamedType(scope, expression)

    case 'FunctionType':
      return checkFunctionType(scope, expression)

    case 'RecordType':
      return checkRecordType(scope, expression)

    case 'BinaryTypeExpression':
      return checkBinaryTypeExpression(scope, expression)
  }
}

function checkNamedType (scope: Scope, expression: ast.NamedType): CheckedTypes {
  const errors: CompileError[] = []
  const types: TypeWithRange[] = []

  if (expression.generics.length > 1) {
    errors.push(new CompileError('Types can have at most one generic', expression.range))
    return { errors, types }
  }

  const generic = expression.generics.at(0)?.name
  const type = expression.name.name === 'none' && generic == null
    ? makeNoneType()
    : getFacet(expression.name.name, generic)?.type()

  if (type == null) {
    const typeName = generic != null ? `${expression.name.name}.${generic}` : expression.name.name
    errors.push(new CompileError(`Unknown type "${typeName}"`, expression.range))
    return { errors, types }
  }

  types.push({ type, range: expression.range })

  return { errors, types }
}

function checkFunctionType (scope: Scope, expression: ast.FunctionType): CheckedTypes {
  const errors: CompileError[] = []
  const types: TypeWithRange[] = []

  const parameterCheck = checkParameters(scope, expression.parameters)
  errors.push(...parameterCheck.errors)

  const returnTypeCheck = checkType(scope, expression.returnType)
  errors.push(...returnTypeCheck.errors)

  const capabilityAnnotations = new Set<string>()

  for (const capability of expression.capabilities) {
    if (capability.name !== 'may_block') {
      errors.push(new CompileError(`Unknown capability "${capability.name}"`, capability.range))
      continue
    }

    if (capabilityAnnotations.has(capability.name)) {
      errors.push(new CompileError(`Duplicate capability "${capability.name}"`, capability.range))
      continue
    }

    capabilityAnnotations.add(capability.name)
  }

  if (parameterCheck.errors.length > 0 || returnTypeCheck.result == null) {
    return { errors, types }
  }

  const facet = FunctionFacet.with({
    parameters: parameterCheck.schema,
    returnType: returnTypeCheck.result,
    capabilities: {
      mayBlock: capabilityAnnotations.has('may_block')
    }
  })

  types.push({ type: facet.type(), range: expression.range })

  return { errors, types }
}

function checkRecordType (scope: Scope, expression: ast.RecordType): CheckedTypes {
  const errors: CompileError[] = []
  const types: TypeWithRange[] = []

  const properties: Record<string, Type> = Object.create(null)

  for (const property of expression.properties) {
    const propertyCheck = checkType(scope, property.propertyType)
    errors.push(...propertyCheck.errors)

    if (propertyCheck.result == null) {
      continue
    }

    if (Object.hasOwn(properties, property.name.name)) {
      errors.push(new CompileError(`Duplicate property name "${property.name.name}"`, property.name.range))
      continue
    }

    properties[property.name.name] = propertyCheck.result
  }

  const facet = RecordFacet.with(properties)
  types.push({ type: facet.type(), range: expression.range })

  return { errors, types }
}

function checkBinaryTypeExpression (scope: Scope, expression: ast.BinaryTypeExpression): CheckedTypes {
  switch (expression.operator) {
    case '+':
      return checkCombinedType(scope, expression)

    case '|':
      return checkUnionType(scope, expression)
  }
}

function checkCombinedType (scope: Scope, expression: ast.BinaryTypeExpression): CheckedTypes {
  const errors: CompileError[] = []
  const types: TypeWithRange[] = []

  for (const child of [expression.left, expression.right]) {
    const childCheck = checkTypes(scope, child)
    errors.push(...childCheck.errors)
    types.push(...childCheck.types)
  }

  return { errors, types }
}

function checkUnionType (scope: Scope, expression: ast.BinaryTypeExpression): CheckedTypes {
  const errors: CompileError[] = []
  const members: Type[] = []

  for (const child of [expression.left, expression.right]) {
    const childCheck = checkType(scope, child)
    errors.push(...childCheck.errors)
    if (childCheck.result != null) {
      members.push(childCheck.result)
    }
  }

  const types: TypeWithRange[] = []

  if (errors.length > 0 || members.length === 0) {
    return { errors, types }
  }

  types.push({ type: computeTypeUnion(members), range: expression.range })

  return { errors, types }
}
