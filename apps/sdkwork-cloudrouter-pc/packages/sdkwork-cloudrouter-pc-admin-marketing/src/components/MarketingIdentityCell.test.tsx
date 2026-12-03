// 「名称 + 编号」单元格契约：第一行名称、第二行编号；名称缺失时只显示编号，
// 编号缺失时显示占位符，且不会把同一个编号渲染两遍。
// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { MarketingIdentityCell } from './MarketingIdentityCell';

afterEach(cleanup);

describe('MarketingIdentityCell', () => {
  it('renders the name above the identifier', () => {
    const { container } = render(<MarketingIdentityCell primary="Welcome Coupon" secondary="CP-1" />);

    const name = screen.getByText('Welcome Coupon');
    const identifier = screen.getByText('CP-1');
    expect(name.compareDocumentPosition(identifier)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(container.querySelectorAll('span')).toHaveLength(2);
  });

  it('renders only the identifier when the name is unresolved', () => {
    const { container } = render(<MarketingIdentityCell primary="" secondary="CP-1" />);

    expect(screen.getByText('CP-1')).toBeInTheDocument();
    expect(container.querySelectorAll('span')).toHaveLength(1);
    expect(container.textContent).toBe('CP-1');
  });

  it('renders the empty placeholder when the identifier is missing', () => {
    render(<MarketingIdentityCell primary="Welcome Coupon" secondary="   " />);

    expect(screen.getByText('—')).toBeInTheDocument();
    expect(screen.queryByText('Welcome Coupon')).not.toBeInTheDocument();
  });
});
