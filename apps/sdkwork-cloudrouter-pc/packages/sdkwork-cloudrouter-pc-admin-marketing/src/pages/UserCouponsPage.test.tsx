// 钱包券（领取记录）止损操作契约：
// - 只有 claimed / active / pending 的行可以作废或延期；其余行按钮禁用并给出原因；
// - 作废必须填写原因（1..256，trim 后非空），确认后以原因调用 `userCoupons.voids.create`；
// - 延期把 `datetime-local` 转换成 RFC 3339 后调用 `userCoupons.extensions.create`，
//   并展示服务端返回的新到期时间；
// - 400（过去时间）把 ProblemDetail 原文贴回字段下方；409/404 展示问题信息 + 可复制 traceId。
// 运行：pnpm --filter @sdkwork/cloudrouter-pc-admin-marketing test
// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  backendExtendPromotionUserCoupon,
  backendPromotionUserCouponsList,
  backendRevealPromotionUserCouponCode,
  backendVoidPromotionUserCoupon,
  formatMarketingTimestamp,
  toDatetimeLocal,
} from '../marketingService';
import { UserCouponsPage } from './UserCouponsPage';

vi.mock('react-i18next', () => {
  const translate = (key: string, fallback?: string, options?: Record<string, unknown>): string => {
    const template = typeof fallback === 'string' ? fallback : key;
    return Object.entries(options ?? {}).reduce(
      (text, [name, value]) => text.replaceAll(`{{${name}}}`, String(value)),
      template,
    );
  };
  return { useTranslation: () => ({ t: translate, i18n: { language: 'en' } }) };
});

vi.mock('../usePromotionReferences', () => ({
  usePromotionReferences: () => ({
    offerNames: { o1: 'Welcome Coupon' },
    stockNames: {},
    stockByOffer: {},
  }),
}));

// 用户目录解析在列表里是异步尽力而为的；测试固定 `u1` 的名称，其余 id 回退显示 ID。
vi.mock('../useUserDirectory', () => ({
  useUserDisplayName: (userId: string) => (userId === 'u1' ? 'Alice Doe' : null),
}));

vi.mock('../marketingService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../marketingService')>();
  return {
    ...actual,
    backendPromotionUserCouponsList: vi.fn(),
    backendVoidPromotionUserCoupon: vi.fn(),
    backendExtendPromotionUserCoupon: vi.fn(),
    backendRevealPromotionUserCouponCode: vi.fn(),
  };
});

const pageInfo = { page: '1', pageSize: '20', totalItems: '1', totalPages: '1', hasMore: false };

const CLAIMED_EXPIRY = '2026-12-01T00:00:00.000Z';

const claimedCoupon = {
  id: 'uc1',
  couponNo: 'CP-1',
  offerId: 'o1',
  couponCode: 'WELC****0001',
  ownerUserId: 'u1',
  status: 'claimed',
  expiresAt: CLAIMED_EXPIRY,
};

const redeemedCoupon = {
  ...claimedCoupon,
  id: 'uc2',
  couponNo: 'CP-2',
  status: 'redeemed',
  redeemedAt: '2026-11-01T00:00:00.000Z',
};

const writeText = vi.fn<(value: string) => Promise<void>>();

beforeEach(() => {
  writeText.mockReset();
  writeText.mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  vi.mocked(backendPromotionUserCouponsList).mockReset();
  vi.mocked(backendVoidPromotionUserCoupon).mockReset();
  vi.mocked(backendExtendPromotionUserCoupon).mockReset();
  vi.mocked(backendRevealPromotionUserCouponCode).mockReset();
  vi.mocked(backendPromotionUserCouponsList).mockResolvedValue({
    items: [claimedCoupon],
    pageInfo,
  } as never);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'clipboard');
});

const voidRowButton = 'Void coupon CP-1';
const extendRowButton = 'Extend coupon CP-1 expiry';

describe('UserCouponsPage identity cells', () => {
  it('shows the coupon name above the coupon number and the user name above the user id', async () => {
    render(<UserCouponsPage />);

    // 优惠券列：名称在上、券编号在下。
    const couponCell = (await screen.findByText('CP-1')).closest('td');
    expect(couponCell).not.toBeNull();
    expect(within(couponCell as HTMLElement).getByText('Welcome Coupon')).toBeInTheDocument();
    // 用户列：用户名称在上、用户 ID 在下。
    const userCell = screen.getByText('u1').closest('td');
    expect(userCell).not.toBeNull();
    expect(within(userCell as HTMLElement).getByText('Alice Doe')).toBeInTheDocument();
  });
});

describe('UserCouponsPage void', () => {
  it('requires a non-blank reason and calls the void service with the trimmed reason', async () => {
    vi.mocked(backendVoidPromotionUserCoupon).mockResolvedValue({ userCouponId: 'uc1', status: 'voided' });
    render(<UserCouponsPage />);

    fireEvent.click(await screen.findByRole('button', { name: voidRowButton }));

    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Void coupon?');
    expect(dialog).toHaveTextContent('Void coupon "CP-1"?');
    expect(dialog).toHaveTextContent('cannot be undone');

    const confirmButton = screen.getByRole('button', { name: 'Void coupon' });
    const reasonInput = screen.getByLabelText('Reason');
    expect(confirmButton).toBeDisabled();

    fireEvent.change(reasonInput, { target: { value: '   ' } });
    expect(confirmButton).toBeDisabled();

    fireEvent.change(reasonInput, { target: { value: '  Customer reported fraud  ' } });
    expect(confirmButton).toBeEnabled();
    fireEvent.click(confirmButton);

    await waitFor(() => expect(backendVoidPromotionUserCoupon).toHaveBeenCalledTimes(1));
    expect(backendVoidPromotionUserCoupon).toHaveBeenCalledWith('uc1', 'Customer reported fraud');
    expect(await screen.findByText('Coupon "CP-1" voided.')).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    // 成功后刷新列表（首次加载 + 刷新）。
    await waitFor(() => expect(backendPromotionUserCouponsList).toHaveBeenCalledTimes(2));
  });

  it('disables void and extend for a redeemed coupon and explains why', async () => {
    vi.mocked(backendPromotionUserCouponsList).mockResolvedValue({
      items: [redeemedCoupon],
      pageInfo,
    } as never);
    render(<UserCouponsPage />);

    const voidButton = await screen.findByRole('button', { name: 'Void coupon CP-2' });
    const extendButton = screen.getByRole('button', { name: 'Extend coupon CP-2 expiry' });

    expect(voidButton).toBeDisabled();
    expect(extendButton).toBeDisabled();
    const explanation = 'Only claimed, active, or pending coupons can be voided or extended; this coupon is redeemed.';
    expect(voidButton).toHaveAttribute('title', explanation);
    expect(extendButton).toHaveAttribute('title', explanation);

    fireEvent.click(voidButton);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(backendVoidPromotionUserCoupon).not.toHaveBeenCalled();
  });

  it('surfaces a 409 problem message with a copyable traceId inside the dialog', async () => {
    vi.mocked(backendVoidPromotionUserCoupon).mockRejectedValue({
      problem: { status: 409, detail: 'Coupon was already redeemed', traceId: 'trace-void-409' },
    });
    render(<UserCouponsPage />);

    fireEvent.click(await screen.findByRole('button', { name: voidRowButton }));
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Fraud ring' } });
    fireEvent.click(screen.getByRole('button', { name: 'Void coupon' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Coupon was already redeemed');
    expect(alert).toHaveTextContent('trace-void-409');
    expect(screen.getByRole('button', { name: 'Copy trace ID' })).toBeInTheDocument();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('closes the dialog and explains a 404 on the page with a traceId', async () => {
    vi.mocked(backendVoidPromotionUserCoupon).mockRejectedValue({
      problem: { status: 404, detail: 'User coupon not found', traceId: 'trace-void-404' },
    });
    render(<UserCouponsPage />);

    fireEvent.click(await screen.findByRole('button', { name: voidRowButton }));
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Fraud ring' } });
    fireEvent.click(screen.getByRole('button', { name: 'Void coupon' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('User coupon not found');
    expect(alert).toHaveTextContent('trace-void-404');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});

describe('UserCouponsPage extend', () => {
  it('converts the datetime-local input to RFC 3339 and shows the new expiry', async () => {
    const newExpiry = '2027-01-02T03:04:00.000Z';
    vi.mocked(backendExtendPromotionUserCoupon).mockResolvedValue({
      userCouponId: 'uc1',
      expiresAt: newExpiry,
    });
    render(<UserCouponsPage />);

    fireEvent.click(await screen.findByRole('button', { name: extendRowButton }));

    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Extend coupon expiry?');
    expect(dialog).toHaveTextContent(`Current expiry: ${formatMarketingTimestamp(CLAIMED_EXPIRY, 'en')}`);

    const expiryInput = screen.getByLabelText('New expiry') as HTMLInputElement;
    // 默认值 = 当前到期时间；最小值 = 现在（datetime-local 形态）。
    expect(expiryInput.value).toBe(toDatetimeLocal(CLAIMED_EXPIRY));
    expect(expiryInput.getAttribute('min')).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/u);

    const localValue = '2027-01-02T03:04';
    fireEvent.change(expiryInput, { target: { value: localValue } });
    fireEvent.click(screen.getByRole('button', { name: 'Extend expiry' }));

    await waitFor(() => expect(backendExtendPromotionUserCoupon).toHaveBeenCalledTimes(1));
    const expectedRfc3339 = new Date(localValue).toISOString();
    expect(expectedRfc3339).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u);
    expect(backendExtendPromotionUserCoupon).toHaveBeenCalledWith('uc1', expectedRfc3339);
    expect(await screen.findByText(
      `Coupon "CP-1" now expires at ${formatMarketingTimestamp(newExpiry, 'en')}.`,
    )).toBeInTheDocument();
    await waitFor(() => expect(backendPromotionUserCouponsList).toHaveBeenCalledTimes(2));
  });

  it('shows the backend 400 past-date problem message inline instead of a generic failure', async () => {
    vi.mocked(backendExtendPromotionUserCoupon).mockRejectedValue({
      problem: {
        status: 400,
        detail: 'expires_at must be later than the database clock',
        traceId: 'trace-extend-400',
      },
    });
    render(<UserCouponsPage />);

    fireEvent.click(await screen.findByRole('button', { name: extendRowButton }));
    fireEvent.change(screen.getByLabelText('New expiry'), { target: { value: '2027-01-02T03:04' } });
    fireEvent.click(screen.getByRole('button', { name: 'Extend expiry' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('expires_at must be later than the database clock');
    expect(alert).toHaveTextContent('trace-extend-400');
    expect(alert).not.toHaveTextContent('Failed to extend the coupon');
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });

  it('blocks a past date locally without calling the service', async () => {
    render(<UserCouponsPage />);

    fireEvent.click(await screen.findByRole('button', { name: extendRowButton }));
    fireEvent.change(screen.getByLabelText('New expiry'), { target: { value: '2020-01-01T00:00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Extend expiry' }));

    expect(await screen.findByText('The new expiry must be in the future.')).toBeInTheDocument();
    expect(backendExtendPromotionUserCoupon).not.toHaveBeenCalled();
  });

  it('surfaces a 409 problem message with a copyable traceId when the coupon state changed', async () => {
    vi.mocked(backendExtendPromotionUserCoupon).mockRejectedValue({
      problem: { status: 409, detail: 'Coupon is no longer extendable', traceId: 'trace-extend-409' },
    });
    render(<UserCouponsPage />);

    fireEvent.click(await screen.findByRole('button', { name: extendRowButton }));
    fireEvent.change(screen.getByLabelText('New expiry'), { target: { value: '2027-01-02T03:04' } });
    fireEvent.click(screen.getByRole('button', { name: 'Extend expiry' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Coupon is no longer extendable');
    expect(alert).toHaveTextContent('trace-extend-409');
    expect(screen.getByRole('button', { name: 'Copy trace ID' })).toBeInTheDocument();
    expect(screen.getByRole('alertdialog')).toBeInTheDocument();
  });
});

describe('UserCouponsPage click-to-copy full code', () => {
  const FULL_CODE = 'WELCOME2026VIP0001';
  const copyCellName = 'Copy full code for coupon CP-1';

  it('reveals the coupon code through the audited operation and copies it without rendering it', async () => {
    vi.mocked(backendRevealPromotionUserCouponCode).mockResolvedValue({
      codeNo: 'CP-1',
      code: FULL_CODE,
    });
    render(<UserCouponsPage />);

    fireEvent.click(await screen.findByRole('button', { name: copyCellName }));

    await waitFor(() => expect(backendRevealPromotionUserCouponCode).toHaveBeenCalledWith('uc1'));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(FULL_CODE));
    expect(await screen.findByText(
      `Full code for row WELC****0001 copied to the clipboard. This access has been recorded in the audit log.`,
    )).toBeInTheDocument();
    // 完整券码不进入列表 DOM，也不需要打开揭示面板。
    expect(document.body.textContent).not.toContain(FULL_CODE);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('WELC****0001')).toBeInTheDocument();
  });

  it('surfaces a reveal problem with a copyable traceId and copies nothing', async () => {
    vi.mocked(backendRevealPromotionUserCouponCode).mockRejectedValue({
      problem: { detail: 'Reveal is not permitted', traceId: 'trace-coupon-reveal' },
    });
    render(<UserCouponsPage />);

    fireEvent.click(await screen.findByRole('button', { name: copyCellName }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Reveal is not permitted');
    expect(alert).toHaveTextContent('trace-coupon-reveal');
    expect(writeText).not.toHaveBeenCalled();
  });

  it('falls back to the audited reveal panel when the clipboard is unavailable', async () => {
    vi.mocked(backendRevealPromotionUserCouponCode).mockResolvedValue({
      codeNo: 'CP-1',
      code: FULL_CODE,
    });
    writeText.mockRejectedValue(new DOMException('denied', 'NotAllowedError'));
    render(<UserCouponsPage />);

    fireEvent.click(await screen.findByRole('button', { name: copyCellName }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(FULL_CODE);
    expect(dialog).toHaveTextContent('This access has been recorded in the audit log.');
  });
});
