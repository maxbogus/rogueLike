/**
 * Story presentation helpers — turn `data/story` into the lines shown by
 * `StoryScene` (the floor's story) and `DialogueScene` (speaker lines).
 *
 * Ported from the `puzzle` donor, but sourced from the rogueLike world-bible
 * (`data/story`) instead of the donor's own generators. Pure domain: no Phaser.
 */

import { ARCHETYPES, FRAGMENTS, WORLD_LEVELS, WORLD_RULES, type WorldLevel } from '../data/story';
import { themeForFloor } from '../procedural/DungeonGenerator';

/** World-level entry for a floor on a difficulty tier (follows the tier's revealed cycle). */
export function storyLevelForFloor(floor: number, difficulty = 0): WorldLevel {
  const { worldLevel } = themeForFloor(floor, difficulty);
  return WORLD_LEVELS.find((level) => level.level === worldLevel) ?? WORLD_LEVELS[0];
}

export interface FloorStory {
  floor: number;
  worldLevel: number;
  title: string;
  tone: string;
  description: string;
  rules: string[];
}

/** Story text for a floor: its title, tone, description and known world rules. */
export function buildFloorStory(floor: number, difficulty = 0): FloorStory {
  const level = storyLevelForFloor(floor, difficulty);
  const rules = level.rulesKnown
    .map((id) => WORLD_RULES.find((rule) => rule.id === id)?.text)
    .filter((text): text is string => text !== undefined);
  return {
    floor,
    worldLevel: level.level,
    title: level.title,
    tone: level.tone,
    description: level.description,
    rules,
  };
}

/** Render a floor story as the lines the StoryScene displays. */
export function formatFloorStory(story: FloorStory): string[] {
  const lines = [story.title, story.description, story.tone];
  for (const rule of story.rules) {
    lines.push(`— ${rule}`);
  }
  return lines;
}

export interface DialogueLine {
  speaker: string;
  text: string;
}

/** Build the floor's dialogue script from story data (rules/archetypes/fragments). */
export function buildDialogue(floor: number, difficulty = 0): DialogueLine[] {
  const level = storyLevelForFloor(floor, difficulty);
  const lines: DialogueLine[] = [];

  for (const ruleId of level.rulesKnown) {
    const rule = WORLD_RULES.find((candidate) => candidate.id === ruleId);
    if (rule) {
      lines.push({ speaker: 'Мир', text: rule.text });
    }
  }

  for (const archetype of ARCHETYPES) {
    if (archetype.revealedAtLevel <= level.level) {
      lines.push({
        speaker: archetype.name,
        text: `${archetype.behavior}; фон — ${archetype.fon}; риск — ${archetype.risk}.`,
      });
    }
  }

  for (const fragmentId of level.fragments) {
    const fragment = FRAGMENTS.find((candidate) => candidate.id === fragmentId);
    if (fragment) {
      lines.push({
        speaker: fragment.kind === 'memory' ? 'Память' : 'Герой',
        text: fragment.text,
      });
    }
  }

  return lines;
}
