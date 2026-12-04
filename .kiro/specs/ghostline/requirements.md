# Requirements Document

## Introduction

GhostLine is a browser-only emergency communication planning tool for schools and colleges. Users build a directed network of people and communication connections, break channels, people or connections, scan who the message no longer reaches, revive the network with pre-permitted backup connections within a budget, and prepare a printable plan. All computation runs in the browser; data is stored locally.

No real emergency alerts are delivered. All sample data is fictional. No claim is made about guaranteed real-world outcomes.

## Glossary

- **Network**: The directed communication graph (id, name, people, connections).
- **Person**: A node with a name, a role (coordinator or member), an available flag and a canvas position.
- **Coordinator**: A Person with role coordinator; the starting point of a message.
- **Source**: An available Coordinator. Sources are derived from roles; they are not selected separately.
- **Connection**: A directed edge from one Person to another, with a Channel and an isBackup flag.
- **Channel**: One of Phone, SMS, Email or Radio.
- **Backup_Connection**: A Connection with isBackup true. It is inactive unless explicitly activated by the recovery computation or by applying recommendations.
- **FailureScenario**: A set of unavailable Person ids, failed Channels and failed Connection ids.
- **Eligible_Member**: An available Person who is not a Source.
- **Reachability**: The fraction of Eligible_Members reached from Sources over active Connections; null (shown as N/A) when there are zero Eligible_Members.
- **Engine**: The pure TypeScript modules in `src/engine/`.
- **Recovery_Engine**: The Engine module that computes a multi-scenario greedy RecoveryPlan.
- **Backup_Budget**: An integer from 0 to 500 limiting the Backup_Connections a RecoveryPlan may select.
- **RecoveryPlan**: Ordered steps, rejected candidates, per-scenario outcomes, and average and worst resilience.
- **Unrecoverable_Member**: An Eligible_Member who stays unreached in a scenario even when all feasible Backup_Connections are activated.
- **Project**: A saved record of a Network, FailureScenario and Backup_Budget with timestamps.
- **Export_File**: A JSON file with format `ghostline-network` and version 1.
- **Last_Signal_Kit**: A printable plan generated from Engine output.
- **Drill**: A guided five-step exercise (brief, failure, diagnose, revive, debrief) on a fresh sample Network.
- **Command_Center**: The landing page with a live snapshot and the guided demo.
- **App**: The GhostLine web application.

## Requirements

### Requirement 1: Network Editing

**User Story:** As an emergency coordinator, I want to build and edit a directed network of people and connections, so that I can model my institution's phone tree.

#### Acceptance Criteria

1. THE App SHALL limit a Network to 100 Persons and 500 Connections.
2. IF a user adds a Person or Connection beyond a limit, THEN THE App SHALL reject the addition and return a message naming the limit.
3. WHEN a user removes a Person, THE App SHALL remove every Connection that starts or ends at that Person.
4. WHEN a user creates a Connection, THE App SHALL store a Channel (Phone, SMS, Email or Radio) and the isBackup flag on the Connection.
5. IF a Connection would duplicate an existing from→to pair or connect a Person to itself, THEN THE Validator SHALL report a DUPLICATE_EDGE or SELF_LOOP issue.
6. THE Validator SHALL report DUPLICATE_PERSON_ID, DUPLICATE_CONNECTION_ID and MISSING_ENDPOINT issues for invalid Networks.
7. WHEN a user edits a Person's name, role or available flag, THE App SHALL update the Network state immediately.

### Requirement 2: Multi-Source Reachability

**User Story:** As an emergency coordinator, I want to see who a message reaches, so that I know who will be notified.

#### Acceptance Criteria

1. THE Engine SHALL use every available Coordinator as a Source.
2. WHEN reachability is computed, THE Engine SHALL run a multi-source BFS over active Connections and record the hop depth of each reached Person.
3. THE Engine SHALL exclude Backup_Connections from the BFS unless their ids are explicitly activated.
4. THE Engine SHALL exclude self loops, dangling Connections and Connections that touch an unavailable Person.
5. THE Engine SHALL report Reachability as reached Eligible_Members divided by Eligible_Members, in the range 0 to 1.
6. IF there are zero Eligible_Members, THEN THE Engine SHALL report Reachability as null (N/A) and not 100 percent.
7. THE Engine SHALL return identical results for identical inputs and leave its inputs unmodified.

### Requirement 3: Failure Simulation

**User Story:** As an emergency coordinator, I want to fail people, channels and connections, so that I can see the damage before a real emergency.

#### Acceptance Criteria

1. WHEN a user toggles a Person, Channel or Connection failure, THE App SHALL add or remove it in the current FailureScenario without changing the stored Network.
2. THE Engine SHALL treat an unavailable Person as unable to forward messages and as not eligible.
3. THE Engine SHALL treat a Connection as inactive when its id or Channel is failed.
4. WHEN failures are applied, THE Engine SHALL return a new Network and leave the input Network unchanged.
5. WHEN the user clears failures, THE App SHALL reset the FailureScenario to empty.
6. THE Engine SHALL never increase Reachability when additional failures are added.

### Requirement 4: Critical-Member Ranking

**User Story:** As an emergency coordinator, I want to know whose absence hurts most, so that I can back them up.

#### Acceptance Criteria

1. THE Engine SHALL rank every available Person by the count of reached members newly isolated when that Person alone becomes unavailable.
2. THE Engine SHALL order ties by drop (descending) and then by Person id (ascending).
3. THE Engine SHALL report a non-negative drop for each Person.
4. THE App SHALL display the top 10 critical Persons by default.
5. IF the Network has no available Persons, THEN THE Engine SHALL return an empty list.

### Requirement 5: Multi-Scenario Greedy Recovery

**User Story:** As an emergency coordinator, I want recommended backup connections within a budget, so that I can restore communication across several failure scenarios.

#### Acceptance Criteria

1. THE App SHALL offer scenarios: current failures, one outage per Channel, and one unavailable-Person scenario per available Person; the user selects which scenarios to optimise.
2. WHEN a RecoveryPlan is requested, THE Recovery_Engine SHALL repeatedly select the feasible Backup_Connection with the largest gain, where gain is the reached-member count summed over the selected scenarios.
3. WHEN two candidates have equal gain, THE Recovery_Engine SHALL select the candidate with the lexicographically smaller id.
4. THE Recovery_Engine SHALL clamp the Backup_Budget to the range 0 to 500 and select no more steps than the Backup_Budget.
5. THE Recovery_Engine SHALL reject a candidate with a reason: NOT_BACKUP, UNKNOWN_CONNECTION, SELF_LOOP, MISSING_ENDPOINT, DUPLICATE_OF_PRIMARY, DUPLICATE_CANDIDATE or NEVER_USABLE.
6. THE Recovery_Engine SHALL stop with one stop reason: BUDGET_EXHAUSTED, NO_IMPROVEMENT, NO_CANDIDATES, ZERO_BUDGET or NO_SCENARIOS.
7. THE Recovery_Engine SHALL report for each scenario the baseline and recovered Reachability, the still-isolated members and the Unrecoverable_Members.
8. THE Recovery_Engine SHALL report average and worst Reachability, with the worst scenario id, for baseline and recovered states, ignoring null values.
9. THE Recovery_Engine SHALL never reduce Reachability in any scenario compared with the baseline.
10. WHEN the user applies recommendations, THE App SHALL create a new Network with the chosen Backup_Connections promoted to primary, keep the previous Network for revival undo, and allow the user to reset to the original Network.
11. THE Recovery_Engine SHALL return identical plans for identical inputs and leave its inputs unmodified.

### Requirement 6: Engine-Derived Metrics

**User Story:** As an emergency coordinator, I want before and after numbers, so that I can quantify the impact of failures and recovery.

#### Acceptance Criteria

1. THE App SHALL display Reachability, reached count, isolated count and communication depth from Engine output.
2. THE App SHALL display null Reachability as N/A.
3. THE Engine SHALL compute communication depth as the maximum hop depth among reached members, or null when none are reached.
4. THE App SHALL derive every displayed metric from Engine output and not from UI-side calculation.

### Requirement 7: Sample Scenarios

**User Story:** As a new user, I want ready-made examples, so that I can explore without building a Network.

#### Acceptance Criteria

1. THE App SHALL provide three fictional sample scenarios: Small School Phone Tree (10 Persons), College Department Cascade (20 Persons) and District Mutual Aid (40 Persons).
2. WHEN a user loads a sample scenario, THE App SHALL replace the current Network with a fresh copy of that scenario and reset failures.
3. THE App SHALL build each sample scenario so that it passes Network validation and schema parsing, contains a Coordinator and contains at least one Backup_Connection.

### Requirement 8: Projects, Autosave and Export

**User Story:** As an emergency coordinator, I want to save projects locally and share them as files, so that I keep my work.

#### Acceptance Criteria

1. THE App SHALL store Projects in IndexedDB through Dexie.
2. WHEN the Network, FailureScenario, Backup_Budget or project name changes, THE App SHALL save the current Project after a debounce of 800 ms, except while a Project is loading.
3. THE App SHALL list, open, create, rename and delete Projects.
4. IF a Project name is empty after trimming or longer than 100 characters, THEN THE App SHALL reject the rename and return a message.
5. WHEN a Project is read from IndexedDB, THE Validator SHALL parse it with ProjectSchema and validate its Network; IF either check fails, THEN THE App SHALL log the issues and return null without throwing.
6. WHEN the user exports a Project, THE App SHALL produce JSON with format `ghostline-network`, version 1, exportedAt, and the Project name, Network, FailureScenario and Backup_Budget.
7. WHEN the user imports a file, THE Validator SHALL reject it with error messages if it is larger than 1 MB, is not valid JSON, has another format or version, fails ExportFileSchema, has an invalid Network, or lists failures that reference unknown Persons or Connections.
8. THE ExportFileSchema SHALL reject unknown keys and Networks with more than 100 Persons or 500 Connections.
9. FOR ALL valid Projects, importing the exported file SHALL produce data equivalent to the original (round trip).
10. WHEN the user imports a valid file, THE App SHALL replace the current Network or create a new Project, as the user chooses.

### Requirement 9: Graph Visualisation and Accessibility Labels

**User Story:** As an emergency coordinator, I want a visual graph that shows status, so that I see failures at a glance.

#### Acceptance Criteria

1. THE App SHALL render Persons and Connections on a graph canvas.
2. THE App SHALL assign each Person one status: coordinator, reached, isolated or unavailable.
3. THE App SHALL mark failed Connections and active Backup_Connections on the graph.
4. THE App SHALL provide an aria-label for controls that show only an icon.

### Requirement 10: Offline PWA

**User Story:** As an emergency coordinator, I want the app to work offline, so that I can open my plans without a network.

#### Acceptance Criteria

1. WHEN the production build runs, THE App SHALL register a service worker at `/sw.js`.
2. WHEN the service worker installs, THE service worker SHALL precache the files listed in `sw-manifest.json` generated at build time.
3. WHILE the network is unavailable, THE service worker SHALL serve `/index.html` for navigation requests from the cache.
4. THE service worker SHALL handle only same-origin GET requests.
5. WHEN a new cache version activates, THE service worker SHALL delete older `ghostline-shell-` caches.
6. THE App SHALL show the online or offline connection status.

### Requirement 11: Last Signal Kit and Print View

**User Story:** As an emergency coordinator, I want a printable plan, so that I can hand copies to staff.

#### Acceptance Criteria

1. THE Engine SHALL build a Last_Signal_Kit with coordinators, per-person routes (depth, contacted by, channels), unreached members, approved backups, resilience figures, critical members and limitations.
2. THE Last_Signal_Kit SHALL state that no real alerts are sent and that results do not guarantee real-world outcomes.
3. WHEN the user prints the kit, THE App SHALL apply print styles that hide navigation.
4. WHERE a RecoveryPlan has steps, THE Last_Signal_Kit SHALL list the recommended backups as approved.

### Requirement 12: Guided Drills

**User Story:** As an emergency coordinator, I want guided drills, so that I can train my team.

#### Acceptance Criteria

1. THE App SHALL offer three drills: Key relay unavailable, SMS outage and Bridge failure.
2. WHEN a drill runs, THE Engine SHALL use a fresh sample Network and leave the user's Project Network unchanged.
3. THE Engine SHALL derive each drill failure deterministically from Engine output.
4. IF a drill failure cannot be derived, THEN THE Engine SHALL use an empty FailureScenario and report a failure note.
5. THE App SHALL guide the user through brief, failure, diagnose, revive and debrief.
6. WHEN the user submits a diagnosis, THE Engine SHALL classify selected members as correct, missed or wrong against the members who lost contact.

### Requirement 13: Command Center and Guided Demo

**User Story:** As a first-time user, I want a landing page and a guided demo, so that I understand Build, Break, Scan, Revive and Prepare.

#### Acceptance Criteria

1. THE Command_Center SHALL show a live snapshot of the current Network from Engine output.
2. WHEN the user starts the demo, THE App SHALL load the College Department Cascade scenario and show a five-step guide.
3. THE demo guide SHALL allow the user to go to the next step, go back and exit.

## Not implemented / future

These items appeared in earlier drafts. They are not implemented and are not acceptance criteria.

- F1: Undo and redo of graph edits (only revival undo exists).
- F2: Animated failure propagation.
- F3: CSV contact import.
- F4: A combined ResilienceScore formula (0.7 and 0.3 weights); replaced by average and worst Reachability.
- F5: A 500 ms recompute guarantee and a progress indicator for long computations.
- F6: Automated WCAG contrast audit, dark-mode theme and verified viewport-range layout.
- F7: Playwright end-to-end tests.
- F8: Built-in scenario protection and a 50-project soft limit.
