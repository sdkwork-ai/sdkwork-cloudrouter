import { describe, expect, it } from 'vitest';
import {
  deriveModelCatalogFilterOptions,
  resolveModelCatalogGroupToken,
} from './modelCatalog';

describe('resolveModelCatalogGroupToken', () => {
  it('unwraps a group code that arrived as a JSON array', () => {
    // Account-group codes occasionally reach the browser serialized as an
    // array; the sidebar must show `deepseek`, never `["deepseek"]`.
    expect(resolveModelCatalogGroupToken('["deepseek"]')).toBe('deepseek');
    expect(resolveModelCatalogGroupToken('["black_forest_labs"]')).toBe('black_forest_labs');
  });

  it('keeps an already scalar group code untouched', () => {
    expect(resolveModelCatalogGroupToken('deepseek.text')).toBe('deepseek.text');
    expect(resolveModelCatalogGroupToken('  default  ')).toBe('default');
  });

  it('treats an array that wraps nothing as having no identity', () => {
    expect(resolveModelCatalogGroupToken('[]')).toBeNull();
    expect(resolveModelCatalogGroupToken('   ')).toBeNull();
  });
});

describe('deriveModelCatalogFilterOptions group labels', () => {
  it('labels an array-shaped group with the scalar it wraps', () => {
    const options = deriveModelCatalogFilterOptions(
      [],
      [{ key: '["deepseek"]' as never, label: '["deepseek"]', modelCount: 6 }],
      [],
    );

    expect(options.groups).toHaveLength(1);
    expect(options.groups[0]?.key).toBe('deepseek');
    expect(options.groups[0]?.label).toBe('deepseek');
    expect(options.groups[0]?.modelCount).toBe(6);
  });

  it('drops a group whose array carries no scalar', () => {
    const options = deriveModelCatalogFilterOptions(
      [],
      [{ key: '[]' as never, label: '[]', modelCount: 34 }],
      [],
    );

    expect(options.groups).toHaveLength(0);
  });
});
