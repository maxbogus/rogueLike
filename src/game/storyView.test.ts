import { describe, expect, it } from 'vitest';
import { ARCHETYPES, FRAGMENTS, WORLD_RULES } from '../data/story';
import { buildDialogue, buildFloorStory, formatFloorStory, storyLevelForFloor } from './storyView';

describe('storyLevelForFloor', () => {
  it('maps the floor theme cycle to world levels', () => {
    expect(storyLevelForFloor(1).level).toBe(0);
    expect(storyLevelForFloor(1).title).toBe('Поток');
    expect(storyLevelForFloor(2).level).toBe(1);
    expect(storyLevelForFloor(2).title).toBe('Первая точка опоры');
  });

  it('cycles after nine floors on the final tier', () => {
    expect(storyLevelForFloor(10, 2).level).toBe(storyLevelForFloor(1, 2).level);
    expect(storyLevelForFloor(10, 2).title).toBe(storyLevelForFloor(1, 2).title);
  });

  it('keeps early tiers within their revealed world levels', () => {
    expect(storyLevelForFloor(4, 0).level).toBe(0);
    expect(storyLevelForFloor(9, 0).level).toBe(2);
    expect(storyLevelForFloor(6, 1).title).toBe('Типы людей');
    expect(storyLevelForFloor(9, 2).title).toBe('Имя');
  });
});

describe('buildFloorStory', () => {
  it('pulls the floor title, tone, description and known rules from data/story', () => {
    const story = buildFloorStory(1);
    expect(story.title).toBe('Поток');
    expect(story.tone.length).toBeGreaterThan(0);
    expect(story.description.length).toBeGreaterThan(0);
    expect(story.rules).toEqual([]);

    const deep = buildFloorStory(8, 2); // world level 7 — "Что нельзя"
    expect(deep.title).toBe('Что нельзя');
    expect(deep.description.length).toBeGreaterThan(0);
    expect(deep.rules.join('\n')).toContain(WORLD_RULES.find((rule) => rule.id === 'R-7')!.text);
  });
});

describe('formatFloorStory', () => {
  it('renders the floor title, description, tone and rules as lines', () => {
    const lines = formatFloorStory(buildFloorStory(8, 2));
    expect(lines[0]).toBe('Что нельзя');
    expect(lines[1].length).toBeGreaterThan(0);
    expect(lines.join('\n')).toContain('Табу');
  });
});

describe('buildDialogue', () => {
  it('builds non-empty speaker lines from story data', () => {
    const lines = buildDialogue(1);
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.every((line) => line.speaker.length > 0 && line.text.length > 0)).toBe(true);
    expect(lines.some((line) => FRAGMENTS.some((fragment) => fragment.text === line.text))).toBe(
      true,
    );
  });

  it('includes rules and revealed archetypes as the hero climbs', () => {
    const lines = buildDialogue(8, 2);
    const speakers = lines.map((line) => line.speaker);
    expect(speakers).toContain('Мир');
    for (const archetype of ARCHETYPES) {
      expect(speakers).toContain(archetype.name);
    }
    expect(lines.some((line) => line.text.includes('Табу'))).toBe(true);
  });

  it('is deterministic per floor', () => {
    expect(buildDialogue(5, 2)).toEqual(buildDialogue(5, 2));
  });
});
