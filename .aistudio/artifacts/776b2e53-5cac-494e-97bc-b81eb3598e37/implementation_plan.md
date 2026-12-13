# Implementation Plan: Keep Whole Test / Profile Intact on Auto Page Break

Prevent splitting test parameters across multiple pages during report generation and preview. When multiple tests (e.g. CBC, Lipid Profile, LFT) are included in a report and a test cannot fit completely on the current page, the pagination engine will move the entire test/profile to the next page instead of dividing its parameters.

---

## User Requirement & Problem Statement

Currently, when two or more tests are added to a patient report and the report is previewed, the auto page-break algorithm splits the second test across pages—placing some parameters on Page 1 and the remaining parameters on Page 2 with a `(Contd.)` indicator.

The user requirement is:
> **"Page auto break hone per test/profile pura next page per jana chahiye."**
> (When the page auto-breaks, the entire test/profile must move to the next page without splitting parameters).

---

## Proposed Changes

### 1. `src/utils/reportPaginator.ts`
- **Revise Pagination Logic (`paginateReportTests`)**:
  - In the test pagination loop, check whether the entire test group fits in the remaining page capacity (`currentPageUnits + groupHeaderUnits + groupParamCount <= currentLimit`).
  - If the test group does **not** fit:
    - If `currentPageGroups.length > 0` (the current page already has prior test groups), **do not slice or split parameters**.
    - Immediately seal and finalize the current page.
    - Start the next page fresh with `currentPageGroups = []`, reset page units, and evaluate the entire test group on the new page.
  - **Single Giant Test Guard**:
    - Only in the extreme edge case where a single test group by itself on an empty page exceeds the entire page capacity (e.g. a comprehensive 30+ parameter health checkup), slice parameters across pages with continuation heading to avoid infinite loops or clipping.
  - Ensure all page numbers (`Page 1 of 2`, `Page 2 of 2`), headers, patient info boxes, and doctor signature blocks remain accurate and aligned.

### 2. `src/server/pdfReportService.ts`
- **Synchronize Server-Side Vector PDF Generator**:
  - Before rendering each test group, calculate the total vertical height needed for the group: `groupHeaderHeight + (activeParamCount * rowHeight) + commentHeight`.
  - If the current Y position plus the needed height exceeds the page bottom boundary (`currentY + groupNeededHeight > pageHeight - 35`) and the page already has content (`currentY > 45`), trigger `doc.addPage()` before printing the test group header.
  - This ensures downloaded vector PDFs mirror the exact on-screen preview behavior.

---

## Verification Plan

### Automated Checks
1. Run `compile_applet` to confirm clean compilation and zero TypeScript errors.
2. Run `lint_applet` to verify no lint regressions.

### Functional Verification
1. Open report preview with 2 multi-parameter tests (e.g., Complete Blood Count + Lipid Profile / LFT).
2. Verify that Test 1 renders cleanly on Page 1.
3. Verify that Test 2 does NOT have its first few parameters stuck on Page 1; instead, Test 2 begins completely at the top of Page 2 with all of its parameters together.
4. Verify that single massive tests spanning multiple pages still degrade gracefully without overflowing.
5. Verify print preview (`window.print`) and PDF download match the pagination structure.
