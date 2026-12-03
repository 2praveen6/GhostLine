# Requirements Document

## Introduction

GhostLine is a browser-only emergency communication planning tool for schools and
colleges. It lets users build and edit a directed graph of people and communication
links, simulate failures, stress-test critical members, recover broken networks
using pre-approved backup routes, and compare before/after resilience metrics.
The goal is to revive the telephone-tree model with structured failure simulation
so emergency coordinators can discover weaknesses before a real crisis.

No real emergency alerts are delivered. All data is fictional. No claim is made
about guaranteed real-world outcomes.

---

## Glossary

- **TelephoneTree**: The directed communication graph being edited and simulated.
- **Person**: A node in the TelephoneTree representing one contact (student, staff, parent).
- **Link**: A directed edge connecting two Persons, labelled with a channel type.
- **Channel**: The communication medium of a Link (e.g. phone call, SMS, email, radio).
- **Source**: One or more designated root Persons from whom a notification originates.
- **Reachability**: The fraction of Persons reachable from all Sources combined via active Links.
- **SimulatedTree**: An independent copy of the TelephoneTree with failures applied; the original is never mutated.
- **BackupLink**: A candidate Link approved by the user that the recovery engine may activate.
- **LinkBudget**: The maximum number of BackupLinks the recovery engine may activate in one suggestion.
- **RecoveryPlan**: The ordered set of BackupLinks the recovery engine recommends to maximise Reachability within the LinkBudget.
- **StressTest**: A simulation that removes one Person at a time and measures the resulting Reachability drop.
- **ResilienceScore**: A normalised 0–1 value summarising the network's robustness, derived solely from engine outputs.
- **Scenario**: A named snapshot of a TelephoneTree with metadata, persisted locally.
- **Editor**: The main application page where the TelephoneTree is built and simulated.
- **Engine**: The pure TypeScript module that implements all graph algorithms.
- **Validator**: The Zod-schema-based module that parses and validates persisted data.

---

## Requirements

---

### Requirement 1: Directed Communication Graph Editing

**User Story:** As an emergency coordinator, I want to build and edit a directed graph of people and communication links, so that I can model my institution's telephone tree accurately.

#### Acceptance Criteria

1. THE Editor SHALL enforce a maximum of 100 Persons and 500 Links in a single TelephoneTree.
2. IF a user attempts to add a Person when the TelephoneTree already contains 100 Persons, THEN THE Editor SHALL display an error message indicating the Person limit has been reached and not add the Person.
3. WHEN a user adds a Person, THE Editor SHALL assign a unique identifier and a default label in the format "Person N" where N is a positive integer not already used by any existing Person in the TelephoneTree, then display the Person on the canvas.
4. WHEN a user removes a Person, THE Editor SHALL also remove every Link whose source or target is that Person.
5. WHEN a user creates a Link between two Persons, THE Editor SHALL require the user to specify the Channel type, which must be one of: Phone, Radio, SMS, or Email, and store the selected Channel type on the Link.
6. WHEN a user edits a Person's label or a Link's Channel, THE Editor SHALL update the value immediately in the graph store without requiring a separate save action.
7. THE Editor SHALL support undo and redo for every graph mutation (add Person, remove Person, add Link, remove Link, edit label, edit Channel), retaining a history of at least 50 and at most 100 sequential mutations.
8. IF two Persons are already connected by a Link in a given direction, THEN THE Editor SHALL prevent creation of a duplicate Link in the same direction between the same pair and display an error message indicating a duplicate Link already exists.

---

### Requirement 2: Multi-Source BFS Reachability

**User Story:** As an emergency coordinator, I want to designate one or more root Persons as Sources and see which Persons they can reach, so that I know who will receive a notification.

#### Acceptance Criteria

1. THE Editor SHALL allow any non-empty subset of active Persons to be designated as Sources, with a maximum of all Persons in the current graph designated simultaneously.
2. WHEN Sources are set, THE Engine SHALL compute the union of Persons reachable from every Source via a multi-source BFS over active Links, excluding failed Persons and failed Links, visiting each reachable Person exactly once.
3. THE Engine SHALL report Reachability as the fraction of non-Source, non-failed Persons reached divided by the total count of non-Source, non-failed Persons, expressed as a value in the range [0, 1] rounded to four decimal places.
4. WHEN no Sources are designated, THE Engine SHALL return a Reachability of 0 without executing BFS.
5. WHEN all non-Source Persons are failed, THE Engine SHALL return a Reachability of 1 (vacuously all reachable Persons are reached).
6. WHEN the total count of non-Source, non-failed Persons is zero and at least one Source is designated, THE Engine SHALL return a Reachability of 1.
7. WHEN any graph mutation or Source change occurs, THE Engine SHALL recompute and display updated Reachability within 500 milliseconds without requiring a manual refresh.
8. IF a designated Source Person is subsequently marked as failed, THEN THE Engine SHALL remove that Person from the Source set and recompute Reachability before displaying the updated result.

**Correctness Properties**

- **CP-2A (Monotone coverage):** For any graph and Source set S, designating an additional Source S′ ∉ S never decreases Reachability.
- **CP-2B (BFS completeness):** Every Person reachable by a directed path from any Source across active Links appears in the BFS result; no unreachable Person appears in it.
- **CP-2C (Range):** Reachability ∈ [0, 1] for all valid inputs.

---

### Requirement 3: Person, Link, and Channel Failure Simulation

**User Story:** As an emergency coordinator, I want to mark Persons, Links, or entire Channels as failed and observe the effect on the network, so that I can identify vulnerabilities before an emergency.

#### Acceptance Criteria

1. WHEN a user marks a Person as failed, THE Engine SHALL apply the failure to the SimulatedTree only, leaving the original TelephoneTree unchanged.
2. WHEN a user marks a Link as failed, THE Engine SHALL apply the failure to the SimulatedTree only.
3. WHEN a user marks a Channel type as failed, THE Engine SHALL mark every active Link of that Channel type as failed in the SimulatedTree; IF no active Links of that Channel type exist in the SimulatedTree, THEN THE Engine SHALL treat the operation as a no-op and leave the SimulatedTree unchanged.
4. THE Engine SHALL support simultaneous failure of multiple Persons, Links, and Channels in a single simulation run.
5. WHEN a failure is applied, THE Engine SHALL recompute Reachability, isolated Person count, component count, and a failure event log on the SimulatedTree; the failure event log SHALL contain one entry per failed Person or Link, each entry recording the failed entity's identifier and the ISO-8601 timestamp of the failure, with the total entry count not exceeding 1 000.
6. IF a failure is requested for a Person or Link identifier that does not exist in the SimulatedTree, THEN THE Engine SHALL ignore that identifier and continue processing any remaining failures without throwing an error.
7. WHEN the user clears the simulation, THE Editor SHALL restore the SimulatedTree to an independent deep copy of the original TelephoneTree, with all failed flags reset to their original values.

**Correctness Properties**

- **CP-3A (Immutability):** The original TelephoneTree before and after any simulation call is structurally identical (same nodes, edges, and failed flags).
- **CP-3B (Monotone failure):** Applying additional failures to an already-failed SimulatedTree never increases Reachability.

---

### Requirement 4: Critical-Member Stress Testing

**User Story:** As an emergency coordinator, I want to automatically stress-test each Person to find whose absence causes the greatest drop in Reachability, so that I can prioritise backup coverage for them.

#### Acceptance Criteria

1. WHEN a user triggers a stress test, THE Engine SHALL simulate the removal of each non-failed, non-Source Person in turn against the current TelephoneTree, compute the resulting Reachability drop for each, and produce a ranked list ordered from highest to lowest drop; Persons with equal drops SHALL be ordered by their unique identifier in ascending lexicographic order.
2. THE Engine SHALL run each per-Person simulation against the current TelephoneTree (not the SimulatedTree).
3. THE Engine SHALL express the criticality of each Person as the absolute Reachability drop (0–1) caused by removing that Person from the TelephoneTree while keeping all Sources active.
4. IF the graph contains no active, non-Source Persons, THEN THE Engine SHALL return an empty ranked list.
5. THE Editor SHALL display the top 10 critical Persons with their criticality scores; IF fewer than 10 non-failed, non-Source Persons exist, THE Editor SHALL display all of them.

**Correctness Properties**

- **CP-4A (Non-negativity):** Every criticality score produced by a stress test is ≥ 0.
- **CP-4B (Bounded drop):** No criticality score exceeds the baseline Reachability of the unchanged TelephoneTree.

---

### Requirement 5: Greedy Recovery with Backup Links

**User Story:** As an emergency coordinator, I want the system to recommend which pre-approved BackupLinks to activate to maximise Reachability within a fixed LinkBudget, so that I can restore communication quickly during an emergency.

#### Acceptance Criteria

1. THE Editor SHALL allow the user to designate any number of Links that are not currently active in the SimulatedTree as BackupLinks, up to a maximum of 500 BackupLink candidates per TelephoneTree.
2. WHEN the user requests a RecoveryPlan, THE Engine SHALL greedily select BackupLinks, one at a time, each time choosing the candidate that produces the largest marginal increase in Reachability on the SimulatedTree; when two candidates produce equal marginal gain, THE Engine SHALL break the tie by selecting the candidate whose identifier is lexicographically smaller; the Engine SHALL continue until the LinkBudget is exhausted or no candidate improves Reachability.
3. THE Engine SHALL only recommend BackupLinks from the user-approved candidate set; it SHALL NOT invent Links that do not exist in the candidate set.
4. WHEN the LinkBudget is 0, THE Engine SHALL return an empty RecoveryPlan.
5. THE Engine SHALL report, for each selected BackupLink, the marginal Reachability gain it provides, expressed as a fraction in the range [0, 1].
6. IF no BackupLink candidate improves Reachability, THEN THE Engine SHALL return an empty RecoveryPlan with a reason of "no improvement available".
7. THE Editor SHALL display the SimulatedTree Reachability before recovery is applied, the projected Reachability after all RecoveryPlan BackupLinks are activated, and the ordered RecoveryPlan.

**Correctness Properties**

- **CP-5A (Feasibility):** Every BackupLink in a RecoveryPlan is a member of the user-approved candidate set and is not already active in the SimulatedTree.
- **CP-5B (Budget compliance):** The number of BackupLinks in a RecoveryPlan never exceeds the LinkBudget.
- **CP-5C (Monotone recovery):** Projected Reachability after applying a RecoveryPlan is ≥ Reachability before applying it.
- **CP-5D (Idempotence):** Running the recovery engine twice on the same SimulatedTree with the same candidate set and LinkBudget produces the same RecoveryPlan.

---

### Requirement 6: Before/After Reachability and Resilience Metrics

**User Story:** As an emergency coordinator, I want to compare the network's metrics before and after a simulation or recovery, so that I can quantify the impact of failures and improvements.

#### Acceptance Criteria

1. THE Editor SHALL display the following metrics for both the original TelephoneTree and the SimulatedTree simultaneously in a two-column layout:
   - Reachability (fraction, 0–1)
   - Person count (count of non-failed Persons)
   - Link count (count of non-failed Links)
   - Weakly-connected component count
   - Isolated Person count (Persons with no active incoming and no active outgoing Links)
   - ResilienceScore (0–1)
2. THE Engine SHALL compute ResilienceScore using the formula `ResilienceScore = 0.7 × Reachability + 0.3 × (1 − isolatedFraction)`, where `isolatedFraction = isolatedPersonCount / max(activePersonCount, 1)`; the weights 0.7 and 0.3 SHALL be defined as named constants in the Engine source and the full formula SHALL be documented in an inline comment at the point of computation.
3. WHEN no simulation has been run, THE Editor SHALL show identical metric values for both the original TelephoneTree column and the SimulatedTree column.
4. ALL displayed metrics SHALL be derived exclusively from Engine outputs; no metric SHALL be hard-coded or approximated in UI code.
5. WHEN the SimulatedTree has zero active Persons, THE Engine SHALL return Reachability = 0, ResilienceScore = 0, weakly-connected component count = 0, and isolated Person count = 0 without throwing an error.
6. IF the computed ResilienceScore value is outside the range [0, 1], THEN THE Engine SHALL clamp it to the nearest bound before returning it.

**Correctness Properties**

- **CP-6A (Consistency):** ResilienceScore for the SimulatedTree ≤ ResilienceScore for the original TelephoneTree when the SimulatedTree is a strict subset of active nodes and links of the original.

---

### Requirement 7: Built-In Sample Scenarios

**User Story:** As a new user, I want ready-made telephone-tree examples to explore, so that I can understand the tool without building a graph from scratch.

#### Acceptance Criteria

1. THE Editor SHALL provide exactly three built-in Scenarios that cannot be deleted or renamed:
   - **Elementary School**: 25 Persons, three-level star-of-stars topology, channel mix of Phone and SMS.
   - **College Campus**: 60 Persons, clustered departments connected by bridges, channel mix of Email, SMS, and Radio.
   - **District Mutual Aid**: 40 Persons, ring-with-chords topology, channel mix of Phone, Radio, and Email.
2. WHEN a user loads a built-in Scenario, THE Editor SHALL replace the current TelephoneTree canvas with that Scenario's graph without modifying any user-saved Scenario entries in IndexedDB.
3. WHEN a built-in Scenario is loaded, THE Engine SHALL validate it with `ScenarioSchema.safeParse` before rendering; IF validation fails, THEN THE Editor SHALL display an error message indicating the scenario failed to load and render an empty TelephoneTree instead.
4. IF the user attempts to delete or rename a built-in Scenario, THEN THE Editor SHALL reject the action and display an error message indicating that built-in Scenarios cannot be modified.

---

### Requirement 8: Local Save/Load and JSON Import/Export

**User Story:** As an emergency coordinator, I want to save my telephone trees locally and share them as JSON files, so that I can preserve my work and collaborate with colleagues.

#### Acceptance Criteria

1. WHEN the user saves a Scenario, THE Editor SHALL persist it to IndexedDB under a unique identifier with an ISO-8601 savedAt timestamp reflecting the moment of the save action.
2. THE Editor SHALL allow the user to list all saved Scenarios, load a selected Scenario onto the canvas, rename a Scenario to a non-empty string of at most 100 characters, and delete a selected Scenario.
3. WHEN the user exports a Scenario, THE Editor SHALL produce a downloadable JSON file whose structure conforms to `ScenarioSchema`; the filename SHALL be the Scenario name with spaces replaced by hyphens and a `.json` extension appended.
4. WHEN the user imports a JSON file, THE Validator SHALL run `ScenarioSchema.safeParse` on the parsed file contents before accepting it; IF parsing fails, THEN THE Editor SHALL display an error message indicating which fields failed validation and reject the import without modifying IndexedDB.
5. WHEN a Scenario is loaded from IndexedDB, THE Validator SHALL re-validate the stored data with `ScenarioSchema.safeParse`; IF validation fails, THEN THE Editor SHALL log the Zod error to the browser console and render an empty TelephoneTree rather than throwing to the UI.
6. THE Editor SHALL enforce a soft limit of 50 saved Scenarios; WHEN the count of saved Scenarios reaches 50, THE Editor SHALL display a warning message before each subsequent save but SHALL still complete the save.
7. IF the user renames a Scenario to an empty string or a string exceeding 100 characters, THEN THE Editor SHALL reject the rename and display an error message indicating the name constraints.

**Correctness Properties**

- **CP-8A (Round-trip):** For every valid Scenario S, parsing the JSON produced by exporting S yields a Scenario structurally equivalent to S (`parse(export(S)) ≅ S`).

---

### Requirement 9: Accessible Responsive Interface

**User Story:** As an emergency coordinator working on a laptop or large tablet, I want the interface to be accessible and responsive, so that I can use it in varied working conditions.

#### Acceptance Criteria

1. THE Editor SHALL render all primary controls and content panels without horizontal scrolling or clipped text at any viewport width between 768 px and 1920 px.
2. THE Editor SHALL meet WCAG 2.1 Level AA colour-contrast requirements for all text and interactive controls, verified by an automated accessibility audit (minimum contrast ratio 4.5:1 for normal text, 3:1 for large text and UI components).
3. THE Editor SHALL provide keyboard access for all primary actions — add Person, delete selected Person, add Link, run simulation, clear simulation, save Scenario, and open Scenario — such that each action is reachable via Tab focus and activatable via Enter or Space without requiring a pointing device.
4. WHEN the system colour scheme is dark (detected via `prefers-color-scheme: dark`), THE Editor SHALL apply the dark Tailwind theme automatically without requiring any user action.
5. THE Editor SHALL provide a visible text label or an `aria-label` attribute for every control that displays only an icon, with the label text matching the action name used in the keyboard navigation specification.
6. WHILE the Engine is computing a stress test or recovery plan on a graph with ≥ 50 Persons, THE Editor SHALL display a progress indicator that is visible until the computation completes and the results are rendered.

---

## P1 Requirements (Post-MVP)

### Requirement 10: Offline PWA Support

**User Story:** As an emergency coordinator, I want the application to work offline,
so that I can access my plans when the network is unavailable during an emergency.

#### Acceptance Criteria

1. WHERE a service worker is registered, THE Application SHALL cache all static
   assets and serve them when the network is unavailable.
2. WHEN the application is launched offline after a previous online visit, THE
   Editor SHALL load successfully from the cache.
3. THE Application SHALL pass Lighthouse PWA audits for installability and
   offline readiness.

---

### Requirement 11: Printable Communication Plans

**User Story:** As an emergency coordinator, I want to print a formatted
telephone-tree plan, so that I can distribute paper copies to staff.

#### Acceptance Criteria

1. WHEN the user requests a printable plan, THE Editor SHALL render a print-
   friendly view listing all Persons, their direct contacts, and their channel
   types, grouped by tree level from each Source.
2. THE Editor SHALL apply CSS print media styles that suppress navigation controls
   and canvas chrome.

---

### Requirement 12: Guided Simulation Drills

**User Story:** As an emergency coordinator, I want a step-by-step drill mode that
walks me through common failure scenarios, so that I can train my team.

#### Acceptance Criteria

1. THE Drill module SHALL offer at least three pre-scripted drills: single-point
   failure, channel outage, and cascading failure.
2. WHEN the user starts a drill, THE Editor SHALL present each step with an
   instruction, apply the prescribed failure, and prompt the user before continuing.
3. WHEN the drill ends, THE Editor SHALL display a summary of Reachability at each
   step.

---

## P2 Requirements (Future)

### Requirement 13: Animated Failure Propagation

**User Story:** As an emergency coordinator, I want to see failure spreading
through the graph as an animation, so that the cascade is easier to understand.

#### Acceptance Criteria

1. WHEN a cascade simulation runs, THE Editor SHALL animate each failure step with
   a configurable delay between 100 ms and 2000 ms.
2. WHEN the animation is playing, THE Editor SHALL provide pause and step-forward
   controls.

---

### Requirement 14: CSV Import

**User Story:** As an emergency coordinator, I want to import a contact list from
a CSV file, so that I can populate a large telephone tree quickly.

#### Acceptance Criteria

1. WHEN the user uploads a CSV file, THE Validator SHALL parse it and map each row
   to a Person using configurable column bindings.
2. IF a CSV row is malformed or missing a required column, THEN THE Editor SHALL
   report the row number and reason, and skip that row.
3. THE Parser SHALL produce identical output regardless of platform line-ending
   convention (CRLF, LF).

**Correctness Properties**

- **CP-P2A (CSV round-trip):** For any set of valid Person records R, exporting R
  to CSV and importing the result yields a set of Persons structurally equivalent
  to R.
