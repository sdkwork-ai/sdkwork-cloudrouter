import { describe, expect, it } from 'vitest';

import {
  addModelNames,
  filterCandidateModels,
  missingCandidateModels,
  modelKey,
  modelsOutsideCatalog,
  normalizeSupportedModelEntries,
  prependModelNames,
  removeModelName,
  renameModel,
  supportedModelCount,
} from './modelSupport';

describe('supported model items', () => {
  it('adds models in order and drops blanks', () => {
    expect(addModelNames(['deepseek-chat'], ['  deepseek-reasoner  ', '', 'qwen-max'])).toEqual([
      'deepseek-chat',
      'deepseek-reasoner',
      'qwen-max',
    ]);
  });

  it('dedupes case-insensitively so one model never becomes two items', () => {
    expect(addModelNames(['DeepSeek-Chat'], ['deepseek-chat', 'DEEPSEEK-CHAT', 'deepseek-reasoner'])).toEqual([
      'DeepSeek-Chat',
      'deepseek-reasoner',
    ]);
  });

  it('prepends newly added models with the newest first and skips existing names', () => {
    expect(prependModelNames(['deepseek-chat', 'deepseek-reasoner'], ['deepseek-v3', 'deepseek-reasoner', 'deepseek-r1'])).toEqual([
      'deepseek-v3',
      'deepseek-r1',
      'deepseek-chat',
      'deepseek-reasoner',
    ]);
  });

  it('removes every casing variant of the same model', () => {
    expect(removeModelName(['DeepSeek-Chat', 'deepseek-chat', 'deepseek-reasoner'], 'DEEPSEEK-CHAT')).toEqual([
      'deepseek-reasoner',
    ]);
  });

  it('renames a model in place', () => {
    expect(renameModel(['deepseek-chat', 'deepseek-reasoner'], 'deepseek-chat', ' deepseek-v3 ')).toEqual({
      ok: true,
      models: ['deepseek-v3', 'deepseek-reasoner'],
    });
  });

  it('rejects empty and duplicate model names when renaming', () => {
    expect(renameModel(['deepseek-chat', 'deepseek-reasoner'], 'deepseek-chat', '   ')).toEqual({
      ok: false,
      reason: 'empty',
    });
    expect(renameModel(['deepseek-chat', 'deepseek-reasoner'], 'deepseek-chat', 'DeepSeek-Reasoner')).toEqual({
      ok: false,
      reason: 'duplicate',
    });
  });

  it('reports catalog models that are not selected yet, preserving catalog order', () => {
    expect(missingCandidateModels(['Qwen-Max'], ['deepseek-chat', 'qwen-max', 'qwen-plus'])).toEqual([
      'deepseek-chat',
      'qwen-plus',
    ]);
  });

  it('flags selected models that the current catalog no longer offers', () => {
    expect(modelsOutsideCatalog(['legacy-model', 'deepseek-chat'], ['deepseek-chat'])).toEqual(['legacy-model']);
  });

  it('filters the add-model options by keyword and hides selected items', () => {
    expect(filterCandidateModels(
      ['deepseek-chat', 'deepseek-reasoner', 'qwen-max'],
      ['deepseek-chat'],
      'deepseek',
    )).toEqual({ matches: ['deepseek-reasoner'], total: 1 });
  });

  it('caps rendered suggestions but keeps the full match count', () => {
    const candidates = Array.from({ length: 60 }, (_, index) => `model-${index}`);
    expect(filterCandidateModels(candidates, [], '', 50)).toEqual({
      matches: candidates.slice(0, 50),
      total: 60,
    });
  });

  it('merges duplicate vendor entries instead of rendering two cards', () => {
    expect(normalizeSupportedModelEntries([
      { vendorCode: 'deepseek', models: ['deepseek-chat'] },
      { vendorCode: '  ', models: ['ignored'] },
      { vendorCode: 'DeepSeek', models: ['deepseek-chat', 'deepseek-reasoner'] },
    ])).toEqual([
      { vendorCode: 'deepseek', models: ['deepseek-chat', 'deepseek-reasoner'] },
    ]);
  });

  it('counts explicit model items across vendors', () => {
    expect(supportedModelCount([
      { vendorCode: 'deepseek', models: ['a', 'b'] },
      { vendorCode: 'qwen', models: ['c'] },
      { vendorCode: 'empty', models: [] },
    ])).toBe(3);
  });

  it('normalizes model identity for lookups', () => {
    expect(modelKey(' DeepSeek-Chat ')).toBe('deepseek-chat');
  });
});
