# Specification Quality Checklist: Compra, custodia y pago (modernizado)

**Purpose**: Validate specification completeness and quality before proceeding to planning
**Created**: 2026-12-05
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria are technology-agnostic (no implementation details)
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

## Project-Specific Checks

- [x] Every behavior change cites its authorizing business decision
      (A-02/P4, A-04, A-33; and A-03/P6 for the preserved retired-dataset
      guard).
- [x] The frozen referee (235 base tests) and the exact tests that change are
      identified: 3 RN-15 tests (`c03-compra.test.js:190/212/224`) change
      with A-04 and the on-chain purchase golden master is regenerated with
      A-04; the rest are preserved.
- [x] Legacy files and the legacy client are explicitly out of scope and must
      remain untouched (strangler, Principle III).
- [x] Sensitive material (`secret.js`) is neither mentioned nor reproduced.
- [x] The payment source is the authenticated derived index (`price_wei`
      integer), not the extinct Firebase, per the 2026-12-01 closure.
- [x] The specification distinguishes S-03 (purchase/custody/payment) from
      S-04 (fees/withdrawal) and S-05 (delivery/recovery).

## Notes

- Items marked incomplete require spec updates before `/speckit.clarify` or
  `/speckit.plan`.
- The technical mechanism of the ownership verification (contract guard
  and/or prior read in the client) and of the public-key recovery are
  deferred to the plan; the spec states the behavior and cites A-04/A-02.
- The exact wei amounts and gas values are preserved from the frozen tests;
  the plan will state the regeneration procedure for the on-chain master.
- Validation result: PASS (2026-12-05).
