## Fill Pane retains every save message for the lifetime of the story
- where: src/react/stories/Strip.stories.tsx:265 (FillPane)
- scenario: Hold an arrow key on a seam or repeatedly resize the sidebars. Each reported resize adds a string to a growing array and copies all prior strings, although the readout only displays the count and latest message. Memory and the cost of handling a resize grow with the number of gestures.
- evidence: read
- severity: low
- fix: 
- size: function
- cause: unbounded history for a count and last value
- confidence: sure

## StrategyMap can miss a publication between rendering and subscribing
- where: src/react/stories/StrategyMap.tsx:150 (StrategyMap)
- scenario: Mount the map beside a component whose layout effect hides a pane and calls the documented store.flushNow(). The map computed its boxes during render, and the synchronous publication happens before its passive subscription exists. Subscribing does not compare snapshots or invalidate the memo, so the map can keep drawing the hidden pane until a later store change.
- evidence: read
- severity: low
- fix:
- size: function
- cause: passive subscription without a snapshot check
- confidence: sure

## The Show and Fallback example misstates when an initial tab takes selection
- where: src/react/stories/TabStack.stories.tsx:295 (makePolicyStore)
- scenario: Follow the example by putting show: 'dropped' in the initial stack config alongside activeId: 'license' and registering README, LICENSE, and CHANGELOG synchronously as the example does. The comment says each registration would take selection. The store marks the stack as populating on registration, so it skips selection for those registrations and LICENSE still opens.
- evidence: read
- severity: low
- fix:
- size: line
- cause: comment predates initial population window
- confidence: sure

## Files read

src/react/stories/StrategyMap.tsx
src/react/stories/Strip.stories.tsx
src/react/stories/SuccessorPolicy.stories.tsx
src/react/stories/TabStack.stories.tsx

<!-- done: 3 findings, files read: 4 -->
