## Nested strategy limits never receive measured child sizes
- where: src/layout-node-adapter.ts:280 (derivedLimits)
- scenario: Mount a nested strategy whose limits hook returns the widest measured content-sized child as its minimum width, and report a 160px child through the nested ContainerHost. Its layout receives the measurement, but the limits hook receives items built with limitedItem and no natural sizes. The outer layout or seam can shrink the group below 160px even after the inner host measured it.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: design
- cause: limits input skips child measurement projection and its invalidation
- confidence: sure

## Attaching a filtered nested host leaves the outer seam based on the old child set
- where: src/layout-node-adapter.ts:284 (derivedLimits)
- scenario: Lay out a strip containing a nested strip with a visible child whose minimum width is 300px. Then attach the nested ContainerHost with an includeChild filter that excludes that pane. The inner host draws without it, but the already cached outer layout still reserves its 300px floor and restricts the seam until another invalidation. Attaching the host changes which filter derivedLimits reads without changing any store record. Destroying the filtered host can leave the reverse stale result.
- evidence: read
- severity: medium
- fix: src/container-host/wire.ts
- size: design
- cause: outer layout cache does not observe nested host attachment or detachment
- confidence: sure

## Recursive limit lookup keeps using the outer registry after crossing a mounted host
- where: src/layout-node-adapter.ts:286 (derivedLimits)
- scenario: Mount an outer strip with registry A and its nested strip with registry B. The nested strip contains an unhosted group whose custom strategy id is registered only in B and whose limits hook supplies a 200px floor. Laying out the nested strip resolves that group's limits through B, while laying out the outer strip resolves the nested strip through B but then recurses into the group with A. The outer seam misses the floor that the nested layout enforces. The same stale registry is threaded through hasLockedStripDescendant at line 327.
- evidence: read
- severity: medium
- fix:
- size: function
- cause: recursive projections keep the original fallback registry instead of inheriting the current host registry
- confidence: sure

## Files read

src/guide/Draft.tsx
src/guide/demos.css
src/guide/demos.tsx
src/guide/draft.css
src/history.ts
src/index.ts
src/internal-snapshot-registration.ts
src/layout-node-adapter.ts

<!-- done: 3 findings, files read: 8 -->
