## Releasing one resize key while another remains down suppresses its completion report
- where: src/react/AffordanceHandle.tsx:997 (AffordanceHandle.onKeyUp)
- scenario: On a strip separator, hold Right to resize, press Left, then release Left while Right stays down. A host saving sizes on seam.resized gets no report for the released key until Right also comes up or the handle blurs. The Events contract in docs/concepts.md says each resize key reports as it comes up.
- evidence: read
- severity: low
- fix:
- size: function
- cause: report gated on the entire pressed-key set becoming empty
- confidence: sure

## A fixed-width strip pane arms for hiding but release and Enter refuse to hide it
- where: src/react/AffordanceHandle.tsx:443 (AffordanceHandle gesture commit)
- scenario: Use the 800px strip from src/layout/strip.bury.test.ts with a 200px pane whose width floor and cap are both 200px, a flexible neighbor, and neighbor resizing with overshoot set to hide. A 30px push into the fixed pane arms it and announces the hide. In a standard store-backed Container, release or Enter goes through canCommitBury, whose live check rejects both endpoint flags being true, so the pane stays visible despite the strategy explicitly setting pushAtFixedExtent.
- evidence: read
- severity: medium
- fix: src/container-host/strategy-calls.ts
- size: line
- cause: live commit check drops the strategy's fixed-extent permission
- confidence: sure

## A portal moved into a previously unobserved open shadow root stays classified as outside the host
- where: src/react/ParentContext.tsx:323 (useChildRegistry.bind)
- scenario: A Zone has a wrapper with an existing open shadow root containing an empty destination element. A Panel declared under the Zone portals into a separate mount element outside the Zone. Move that mount element into the shadow destination with appendChild without remounting the portal. The Zone host observer cannot see into that root and the portal observer sees only removal from the old location. Its addedNodes-only filter skips refreshing the binding, so drawsHere still excludes the now-drawn panel and its slot is not reconciled by the host. The old portal ancestors also remain observed until an unrelated refresh or teardown.
- evidence: read
- severity: low
- fix:
- size: function
- cause: portal observer ignores removals from the last known parent
- confidence: sure

## A wrapper upgraded after mount can leave panes in their pre-slot order
- where: src/react/ParentContext.tsx:340 (useChildRegistry.bind.updateRoots)
- scenario: Mount two Panels in light DOM order A, B inside a custom-element wrapper under a Zone. After the first commit, define the wrapper so its upgrade attaches an open shadow root and creates named slots in B, A order. The registry subscribed before the root existed. Attaching the root and filling it do not mutate the observed light tree, and slotchange stays inside the new shadow root. The mounted shells keep their identities, so the registry retains A, B in childOrder even though the open slots now draw B, A.
- evidence: read
- severity: low
- fix:
- size: design
- cause: shadow-root discovery only runs on already observed mutations or changed reports
- confidence: likely

## Files read

src/react/AffordanceHandle.tsx
src/react/Container.tsx
src/react/LayoutContext.tsx
src/react/NodeRenderer.tsx
src/react/ParentContext.tsx
src/react/Provider.tsx

<!-- done: 4 findings, files read: 6 -->
