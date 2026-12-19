import { MAX_SEARCH, searchText } from '@/features/search/use-search';

describe('what is searched', () => {
  it('waits for two letters', () => {
    expect(searchText('')).toBeNull();
    expect(searchText(' m ')).toBeNull();
    expect(searchText('me')).toBe('me');
    expect(searchText('दवा')).toBe('दवा');
  });

  it('ignores extra spaces, so "bp  high " is the same search as "bp high"', () => {
    expect(searchText('  bp   high ')).toBe('bp high');
  });

  it('is never longer than the server accepts', () => {
    expect(searchText('x'.repeat(200))).toHaveLength(MAX_SEARCH);
  });
});
