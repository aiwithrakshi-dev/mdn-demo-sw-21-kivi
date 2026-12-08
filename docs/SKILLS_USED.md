<!--
  Kivi · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
  mydesignnexus
-->

# Design Skills Used

Cloned from `https://github.com/aiwithrakshi-dev/claude-design-skills` into `/tmp/claude-design-skills` and applied across Kivi's design system, motion system, screens, and audits:

| Phase / Area | Skills Applied | Impact on Kivi |
|---|---|---|
| Design Foundations | `ux-design-from-scratch`, `ux-color`, `ux-typography`, `ux-layout-spacing-grids`, `ux-iconography`, `design-taste-frontend`, `no-ai-design-slop`, `beautiful-shadows` | Established the "Quiet control room" dark/light token palette (`tokens.css`), neutral layered shadows (`--shadow-1`, `--shadow-2`), strict avoidance of decorative gradients/glass/slop, tabular numeric alignment, and Onest + JetBrains Mono + Noto Sans Kannada/Devanagari typography. |
| Motion & 3D | `gsap-core`, `gsap-react`, `gsap-timeline`, `gsap-scrolltrigger`, `gsap-plugins`, `gsap-utils`, `gsap-performance`, `animation-systems`, `cinematic-gsap-lenis-motion-system`, `gsap-scrolltrigger-storytelling`, `masked-reveal`, `3d-feature-objects`, `build-threejs-scroll-worlds`, `optimize-web-animations`, `emil-design-eng`, `animation-performance`, `choreograph`, `remove-animations` | Built scoped `useGSAP` primitives (`Reveal`, `Stagger`, `DrawPulse`, `useCountTo`), `gsap.matchMedia()` reduced-motion fallbacks, Lenis smooth scrolling on landing only, and instanced R3F "Listening Field" restricted to hero, auth panel, and onboarding finish. |
| Screens & Components | `ux-login-signup`, `ux-onboarding`, `ux-dashboard`, `ux-tables`, `ux-cards`, `ux-inputs-and-forms`, `ux-selection-controls`, `ux-buttons`, `ux-navigation`, `ux-menus`, `ux-search`, `ux-modals-and-dialogs`, `ux-tooltips`, `ux-empty-states`, `ux-loaders-and-progress`, `ux-error-recovery`, `ux-notifications-and-toasts`, `ux-activity-feed`, `ux-settings`, `ux-microcopy`, `ux-contact-support`, `ux-landing-page`, `product-proof-saas` | Shaped every view in Kivi: demo sign-in chips, virtualised Calls table, sticky WaveformPlayer + TranscriptView replay, ClusterCards, RunMatrix, IncidentTimeline, KnowledgePackEditor, and proof-driven landing page. |
| Audits & Verification | `ux-heuristics-audit`, `ux-accessibility-audit`, `ux-aesthetics-audit`, `ux-mobile-responsiveness-audit`, `ux-microcopy-audit`, `ux-information-architecture-audit`, `ux-dark-patterns-audit`, `ux-design-review`, `web-interface-guidelines`, `improve-ui`, `baseline-ui`, `fixing-accessibility`, `fixing-metadata`, `fixing-motion-performance`, `break-ui`, `audit-ai-design-slop`, `stitched-full-page-capture`, `workflow-score-to-target`, `audit-verify-explain-grade-5`, `iterate-until-verified` | Guided the Playwright multi-viewport UI audit (`scripts/ui-audit.ts`), WCAG 2.2 AA contrast & keyboard checks, and end-to-end feature execution audit (`scripts/click-audit.ts`). |
