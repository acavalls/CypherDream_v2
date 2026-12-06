# Specification Quality Checklist: Cobro, comisiones y cierre (S-04)

**Purpose**: Validate specification completeness and quality before planning
**Created**: 2026-12-06
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] No implementation details (languages, frameworks, APIs)
- [x] Focused on user value and business needs
- [x] Written for non-technical stakeholders
- [x] All mandatory sections completed

## Requirement Completeness

- [x] No [NEEDS CLARIFICATION] markers remain (Q1 resuelta: la comisión absorbe el redondeo)
- [x] Requirements are testable and unambiguous
- [x] Success criteria are measurable
- [x] Success criteria are technology-agnostic
- [x] All acceptance scenarios are defined
- [x] Edge cases are identified
- [x] Scope is clearly bounded
- [x] Dependencies and assumptions identified

## Feature Readiness

- [x] All functional requirements have clear acceptance criteria
- [x] User scenarios cover primary flows
- [x] Feature meets measurable outcomes defined in Success Criteria
- [x] No implementation details leak into specification

## Notes

- Q1 resuelta (2026-12-06): la comisión absorbe el redondeo; vendedor =
  ⌊saldo·95/100⌋ (igual que hoy), comisión = saldo − vendedor, 0 huérfanos.
  Fija los valores de las fronteras 19/20/21/99 wei en `c05-retiro` y
  `06-reparto` (19→18/1, 20→19/1, 21→19/2, 99→94/5).
- A-23 ya está resuelto en el cliente moderno (`client-v2/src/lib/price.ts`,
  conversión exacta por string); la spec lo verifica y preserva el legado.
