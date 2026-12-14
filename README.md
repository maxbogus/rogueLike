# RogueLike: Rapid Prototyping Proof of Concept

A fully playable roguelike game engine developed under a strict 24-hour timebox. The core playable loop, including procedural generation and combat systems, was delivered in **5 hours and 20 minutes**.

This repository serves as a demonstration of rapid scoping, aggressive prioritization, and fast execution of a complete software product from scratch.

## Core Features (Delivered in v1.0)

- **World Generation**: Procedural level creation with random item and enemy placement.
- **Visibility**: Fog of war system restricting player vision to explored areas.
- **Entity System**: Interactive monsters and environmental traps.
- **Player Progression**: Fully functional inventory managing weapons, armor, and potions.
- **Interaction**: Floor item pickup and equipment mechanics.

## Tech Stack

- **Frontend**: React (component-based UI rendering)
- **Build Tooling**: Yarn, custom build scripts
- **Assets**: Inline SVG icons (zero external CSS dependencies for core rendering)

## Product Roadmap (Backlog)

The initial timebox forced strict prioritization. The following features are scoped for future iterations:

### Phase 2: Core Polish (Should Have)

- [ ] Persistent state: Save player stats and progress between sessions.
- [ ] Difficulty scaling: Dynamic enemy stats based on player level.
- [ ] Visual refinement: Unified color scheme and improved markup structure.

### Phase 3: Expansion (Nice to Have)

- [ ] External persistence: Backend API for global leaderboards and stats.
- [ ] Alternative entry point: Telegram Bot integration for turn-based remote play.
- [ ] Narrative layer: Basic story progression and lore integration.

## Development & Execution Strategy

This project was built using aggressive scope management:

1. **Must-Have First**: Core mechanics (movement, combat, inventory) were prioritized over visuals.
2. **Zero External Dependencies**: Avoided heavy game engines or UI libraries to maintain build speed and control.
3. **Iterative Refinement**: Commit history shows rapid cycles of formatting fixes, map detail additions, and starting position corrections.

## Running the Project

```bash
# Install dependencies
yarn install

# Start development server
yarn serve

# Build for production
yarn build
```
