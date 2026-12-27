import { isFacetType } from '../../type-system/guards.ts'
import { computeTypeUnion, getPossibleTypeAtoms } from '../../type-system/transforms.ts'
import type { AtomicType, FacetType, Type } from '../../type-system/types.ts'

type CheckUnary = (type: AtomicType) => Type | undefined
type CheckBinary = (left: AtomicType, right: AtomicType) => Type | undefined
type CheckBinaryFacet = (left: FacetType, right: FacetType) => Type | undefined

export function liftOverAtomicType (operand: Type, check: CheckUnary): Type | undefined {
  const results: Type[] = []

  for (const member of getPossibleTypeAtoms(operand)) {
    const result = check(member)

    // If the operation is invalid for any member, it is invalid for the entire union.
    if (result == null) {
      return undefined
    }

    results.push(result)
  }

  return computeTypeUnion(results)
}

export function liftOverAtomicTypes (left: Type, right: Type, check: CheckBinary): Type | undefined {
  return liftOverAtomicType(left, (leftFacet) => {
    return liftOverAtomicType(right, (rightFacet) => {
      return check(leftFacet, rightFacet)
    })
  })
}

export function liftOverAtomicFacets (left: Type, right: Type, check: CheckBinaryFacet): Type | undefined {
  return liftOverAtomicType(left, (leftFacet) => {
    if (!isFacetType(leftFacet)) {
      return undefined
    }

    return liftOverAtomicType(right, (rightFacet) => {
      if (!isFacetType(rightFacet)) {
        return undefined
      }

      return check(leftFacet, rightFacet)
    })
  })
}
