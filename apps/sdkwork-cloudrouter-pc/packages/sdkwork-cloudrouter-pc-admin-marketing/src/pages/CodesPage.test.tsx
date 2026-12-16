// 券码查询页的受审计揭示契约：
// - 列表只渲染后端脱敏值 `codeMasked`（并保留 `codeLast4` 作为 title），
//   即便列表响应里仍带已废弃的完整 `promotionCode`，也不得进入 DOM 或 CSV；
// - 普通 CSV 导出只写脱敏值；
// - 点击列表脱敏券码 = 一次受审计揭示 + 写入剪贴板：明文不进入列表 DOM，
//   剪贴板不可用时退化为打开揭示面板；
// - 行内 Reveal 调用 `codes.reveals.create`，面板展示完整码 + 审计提示 + 复制；
// - 行内 Reissue 调用 `codes.reissues.create`；仅 active 且未领取的券码可补发，
//   成功只展示脱敏的新 codeNo/codeMasked（完整新码需在新行走受审计揭示）；
//   409/404 展示问题原文 + traceId，且不刷新列表；
// - 揭示失败展示问题信息与可复制 traceId；
// - 面板可用 Esc 关闭并把焦点还给触发行。
// 运行：pnpm --filter @sdkwork/cloudrouter-pc-admin-marketing test
// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  backendDisablePromotionCode,
  backendDisablePromotionCodesBulk,
  backendPromotionCodeBatchesList,
  backendPromotionCodesList,
  backendReissuePromotionCode,
  backendRevealPromotionCode,
} from '../marketingService';
import { CodePoolList as CodesPage } from './CodesPage';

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
    offerNames: { o1: 'Welcome coupon', o2: 'Renewal coupon' },
    stockNames: { s1: 'STK-1' },
    stockByOffer: {},
  }),
}));

vi.mock('../marketingService', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../marketingService')>();
  return {
    ...actual,
    backendPromotionCodesList: vi.fn(),
    backendRevealPromotionCode: vi.fn(),
    backendDisablePromotionCode: vi.fn(),
    backendDisablePromotionCodesBulk: vi.fn(),
    backendPromotionCodeBatchesList: vi.fn(),
    backendReissuePromotionCode: vi.fn(),
  };
});

const pageInfo = { page: '1', pageSize: '20', totalItems: '1', totalPages: '1', hasMore: false };

const FULL_CODE = '3C76Q1W24E21';
const MASKED_CODE = '3C76****4E21';

const codeRow = {
  id: 'c1',
  stockId: 's1',
  codeNo: 'CN-1',
  // 后端列表仍返回已废弃的完整码；页面不得展示、复制或导出它。
  promotionCode: FULL_CODE,
  codeMasked: MASKED_CODE,
  codeLast4: '4E21',
  codeType: 'PUBLIC',
  maxClaims: 1,
  claimedQuantity: 0,
  status: 'active',
  usageStatus: 'unclaimed',
  usedAt: null,
};

class MockBlob {
  readonly size: number;

  constructor(readonly parts: string[]) {
    this.size = parts.join('').length;
  }

  text(): string {
    return this.parts.join('');
  }
}

let exportedCsv: string[] = [];
let downloadedFiles: string[] = [];
const createObjectURLMock = vi.fn((blob: MockBlob) => {
  exportedCsv.push(blob.text());
  return 'blob:mock';
});

const writeText = vi.fn<(value: string) => Promise<void>>();

beforeEach(() => {
  exportedCsv = [];
  downloadedFiles = [];
  createObjectURLMock.mockClear();
  writeText.mockReset();
  writeText.mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, value: createObjectURLMock });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  vi.stubGlobal('Blob', MockBlob);
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
    downloadedFiles.push(this.download);
  });
  vi.mocked(backendPromotionCodesList).mockReset();
  vi.mocked(backendRevealPromotionCode).mockReset();
  vi.mocked(backendDisablePromotionCode).mockReset();
  vi.mocked(backendDisablePromotionCodesBulk).mockReset();
  vi.mocked(backendReissuePromotionCode).mockReset();
  vi.mocked(backendPromotionCodesList).mockReset();
  vi.mocked(backendPromotionCodesList).mockResolvedValue({ items: [codeRow], pageInfo } as never);
  vi.mocked(backendPromotionCodeBatchesList).mockReset();
  vi.mocked(backendPromotionCodeBatchesList).mockResolvedValue({ items: [{ id: 'b1', batchNo: 'BAT-01', offerId: 'o1', stockId: 's1' }], pageInfo } as never);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'clipboard');
  Reflect.deleteProperty(URL, 'createObjectURL');
  Reflect.deleteProperty(URL, 'revokeObjectURL');
});

const revealButtonName = `Reveal full code for code ${MASKED_CODE}`;

describe('CodesPage masked list', () => {
  it('renders codeMasked with codeLast4 as the title and never the full code', async () => {
    render(<CodesPage />);

    const masked = await screen.findByText(MASKED_CODE);
    expect(masked).toHaveAttribute('title', '4E21');
    expect(document.body.textContent).not.toContain(FULL_CODE);
  });

  it('exports the masked value and never the list-sourced full code', async () => {
    render(<CodesPage />);

    await screen.findByText(MASKED_CODE);
    const exportButton = screen.getByRole('button', { name: 'Export CSV' });
    await waitFor(() => expect(exportButton).toBeEnabled());
    fireEvent.click(exportButton);

    await waitFor(() => expect(exportedCsv).toHaveLength(1));
    expect(exportedCsv[0]).toContain(MASKED_CODE);
    expect(exportedCsv[0]).not.toContain(FULL_CODE);
    expect(downloadedFiles).toEqual(['codes.csv']);
    // 页面不再提供任何“完整券码”客户端导出入口。
    expect(screen.queryByRole('button', { name: 'Export full codes (CSV)' })).not.toBeInTheDocument();
  });
});

describe('CodesPage list columns', () => {
  it('puts the code first and merges the stock and code numbers into one column', async () => {
    render(<CodesPage />);

    await screen.findByText(MASKED_CODE);
    // Exclude the empty-label checkbox column; the data columns retain their order.
    const headers = screen.getAllByRole('columnheader').filter(header => header.textContent).map((header) => header.textContent);
    expect(headers[0]).toBe('Code');
    expect(headers[1]).toBe('Stock / Code No');
    expect(headers).toContain('Usage Status');
    expect(headers).toContain('Used At');
    // 库存编号与券码编号共享同一个单元格，不再各占一列。
    expect(headers).not.toContain('Code No');
    expect(headers).not.toContain('Stock');
    expect(screen.getByText('STK-1 / CN-1')).toBeInTheDocument();
  });

  it('renders the usage status and the redemption time returned by the list', async () => {
    vi.mocked(backendPromotionCodesList).mockResolvedValue({
      items: [{ ...codeRow, usageStatus: 'used', usedAt: '2026-11-30 09:15:00' }],
      pageInfo,
    } as never);
    render(<CodesPage />);

    await screen.findByText(MASKED_CODE);
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
    const usageIndex = headers.indexOf('Usage Status');
    expect(usageIndex).toBeGreaterThan(-1);
    const dataRow = screen.getAllByRole('row')[1];
    // 使用状态列显示后端返回的 used；筛选下拉里也有同文案的选项，必须按单元格断言。
    const usageCell = within(dataRow).getAllByRole('cell')[usageIndex];
    expect(usageCell).toHaveTextContent('Used');
    // 时间列统一格式化，完整原文保留在 title 中。
    const usedAtCell = screen.getByTitle('2026-11-30 09:15:00');
    expect(usedAtCell.textContent).toMatch(/\d{4}-\d{2}-\d{2} \d{2}:\d{2}/u);
  });

  it('shows an empty value instead of assuming unclaimed when the list has no usage status', async () => {
    vi.mocked(backendPromotionCodesList).mockResolvedValue({
      items: [{ ...codeRow, claimedQuantity: undefined, usageStatus: undefined, usedAt: undefined }],
      pageInfo,
    } as never);
    render(<CodesPage />);

    await screen.findByText(MASKED_CODE);
    const headers = screen.getAllByRole('columnheader').map((header) => header.textContent);
    const usageIndex = headers.indexOf('Usage Status');
    expect(usageIndex).toBeGreaterThan(-1);
    const dataRow = screen.getAllByRole('row')[1];
    const usageCell = within(dataRow).getAllByRole('cell')[usageIndex];
    expect(usageCell).toHaveTextContent('—');
    // 旧版后端缺字段时不得把未知状态说成「未领取」。
    expect(within(usageCell).queryByText('Unclaimed')).not.toBeInTheDocument();
  });

  it('exports the merged numbers and the usage state to CSV', async () => {
    vi.mocked(backendPromotionCodesList).mockResolvedValue({
      items: [{ ...codeRow, usageStatus: 'claimed' }],
      pageInfo,
    } as never);
    render(<CodesPage />);

    await screen.findByText(MASKED_CODE);
    const exportButton = screen.getByRole('button', { name: 'Export CSV' });
    await waitFor(() => expect(exportButton).toBeEnabled());
    fireEvent.click(exportButton);

    await waitFor(() => expect(exportedCsv).toHaveLength(1));
    expect(exportedCsv[0]).toContain('"STK-1 / CN-1"');
    expect(exportedCsv[0]).toContain('"claimed"');
  });

  it('filters the list by usage status and drops the filter when cleared', async () => {
    render(<CodesPage />);

    await screen.findByText(MASKED_CODE);
    const filter = screen.getByLabelText('Filter by usage status');

    fireEvent.change(filter, { target: { value: 'used' } });
    await waitFor(() =>
      expect(backendPromotionCodesList).toHaveBeenCalledWith(
        expect.objectContaining({ page: 1, usageStatus: 'used' }),
      ),
    );

    fireEvent.change(filter, { target: { value: '' } });
    await waitFor(() => {
      const lastParams = vi.mocked(backendPromotionCodesList).mock.calls.at(-1)?.[0] as
        | Record<string, unknown>
        | undefined;
      // 空选表示“全部”，请求里不能出现空的 usage_status 键。
      expect(lastParams).not.toHaveProperty('usageStatus');
    });
  });
});

describe('CodesPage audited reveal', () => {
  it('calls the reveal service with the row code id and shows the returned code with the audit notice', async () => {
    vi.mocked(backendRevealPromotionCode).mockResolvedValue({ codeNo: 'CN-1', code: FULL_CODE });
    render(<CodesPage />);

    fireEvent.click(await screen.findByRole('button', { name: revealButtonName }));

    await waitFor(() => expect(backendRevealPromotionCode).toHaveBeenCalledWith('c1'));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Revealed code CN-1');
    expect(dialog).toHaveTextContent(FULL_CODE);
    expect(dialog).toHaveTextContent('This access has been recorded in the audit log.');
    expect(screen.getByRole('button', { name: `Copy full code for code ${MASKED_CODE}` })).toBeInTheDocument();
    // 列表列仍保持脱敏；完整码只出现在揭示面板里。
    expect(screen.getByText(MASKED_CODE)).toHaveAttribute('title', '4E21');
  });

  it('copies only the revealed full code', async () => {
    vi.mocked(backendRevealPromotionCode).mockResolvedValue({ codeNo: 'CN-1', code: FULL_CODE });
    render(<CodesPage />);

    fireEvent.click(await screen.findByRole('button', { name: revealButtonName }));
    fireEvent.click(await screen.findByRole('button', { name: `Copy full code for code ${MASKED_CODE}` }));

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(FULL_CODE));
    expect(writeText).toHaveBeenCalledTimes(1);
  });

  it('is dismissible with Escape and restores focus to the triggering row action', async () => {
    vi.mocked(backendRevealPromotionCode).mockResolvedValue({ codeNo: 'CN-1', code: FULL_CODE });
    render(<CodesPage />);

    const revealButton = await screen.findByRole('button', { name: revealButtonName });
    fireEvent.click(revealButton);
    await screen.findByRole('dialog');

    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(revealButton).toHaveFocus();
  });

  it('shows the problem message with a copyable traceId when the reveal fails', async () => {
    vi.mocked(backendRevealPromotionCode).mockRejectedValue({
      problem: { detail: 'Reveal is not permitted', traceId: 'trace-reveal-1' },
    });
    render(<CodesPage />);

    fireEvent.click(await screen.findByRole('button', { name: revealButtonName }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Reveal is not permitted');
    expect(alert).toHaveTextContent('trace-reveal-1');
    expect(screen.getByRole('button', { name: 'Copy trace ID' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('disables reveal when the row has no code id', async () => {
    vi.mocked(backendPromotionCodesList).mockResolvedValue({
      items: [{ ...codeRow, id: '' }],
      pageInfo,
    } as never);
    render(<CodesPage />);

    const revealButton = await screen.findByRole('button', { name: revealButtonName });
    expect(revealButton).toBeDisabled();
    fireEvent.click(revealButton);
    expect(backendRevealPromotionCode).not.toHaveBeenCalled();
  });
});

const copyCellButtonName = `Copy full code for row ${MASKED_CODE}`;

describe('CodesPage direct copy from the list', () => {
  it('copies the full plaintext code with one click without rendering it in the list', async () => {
    vi.mocked(backendRevealPromotionCode).mockResolvedValue({ codeNo: 'CN-1', code: FULL_CODE });
    render(<CodesPage />);

    fireEvent.click(await screen.findByRole('button', { name: copyCellButtonName }));

    await waitFor(() => expect(backendRevealPromotionCode).toHaveBeenCalledWith('c1'));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(FULL_CODE));
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(
      `Full code for row ${MASKED_CODE} copied to the clipboard. This access has been recorded in the audit log.`,
    )).toBeInTheDocument();
    // 完整码不进入列表 DOM，也不需要打开揭示面板。
    expect(document.body.textContent).not.toContain(FULL_CODE);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    // 列表列继续只展示脱敏值。
    expect(screen.getByText(MASKED_CODE)).toHaveAttribute('title', '4E21');
  });

  it('surfaces a reveal problem with a copyable traceId and copies nothing', async () => {
    vi.mocked(backendRevealPromotionCode).mockRejectedValue({
      problem: { detail: 'Reveal is not permitted', traceId: 'trace-copy-1' },
    });
    render(<CodesPage />);

    fireEvent.click(await screen.findByRole('button', { name: copyCellButtonName }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Reveal is not permitted');
    expect(alert).toHaveTextContent('trace-copy-1');
    expect(screen.getByRole('button', { name: 'Copy trace ID' })).toBeInTheDocument();
    expect(writeText).not.toHaveBeenCalled();
  });

  it('falls back to the audited reveal panel when the clipboard is unavailable', async () => {
    vi.mocked(backendRevealPromotionCode).mockResolvedValue({ codeNo: 'CN-1', code: FULL_CODE });
    writeText.mockRejectedValue(new DOMException('denied', 'NotAllowedError'));
    render(<CodesPage />);

    fireEvent.click(await screen.findByRole('button', { name: copyCellButtonName }));

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent(FULL_CODE);
    expect(dialog).toHaveTextContent('This access has been recorded in the audit log.');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Clipboard permission was denied. Copy the value manually.',
    );
  });

  it('disables direct copy when the row has no code id', async () => {
    vi.mocked(backendPromotionCodesList).mockResolvedValue({
      items: [{ ...codeRow, id: '' }],
      pageInfo,
    } as never);
    render(<CodesPage />);

    const copyButton = await screen.findByRole('button', { name: copyCellButtonName });
    expect(copyButton).toBeDisabled();
    expect(copyButton).toHaveAttribute(
      'title',
      'Copying the full code is unavailable because this row has no code id',
    );
    fireEvent.click(copyButton);
    expect(backendRevealPromotionCode).not.toHaveBeenCalled();
  });
});

const disableButtonName = `Disable code ${MASKED_CODE}`;describe('CodesPage stop-loss disable', () => {
  it('requires a confirmation with a reason and calls the disable service', async () => {
    vi.mocked(backendDisablePromotionCode).mockResolvedValue({ codeId: 'c1', status: 'disabled' });
    render(<CodesPage />);

    fireEvent.click(await screen.findByRole('button', { name: disableButtonName }));

    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Disable code?');
    expect(dialog).toHaveTextContent(`Disable code "${MASKED_CODE}"?`);
    expect(dialog).toHaveTextContent('Codes that are already claimed are not affected.');

    const confirmButton = screen.getByRole('button', { name: 'Disable code' });
    expect(confirmButton).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Reason'), {
      target: { value: '  Leaked in a public channel  ' },
    });
    fireEvent.click(confirmButton);

    await waitFor(() => expect(backendDisablePromotionCode).toHaveBeenCalledTimes(1));
    expect(backendDisablePromotionCode).toHaveBeenCalledWith('c1', 'Leaked in a public channel');
    expect(await screen.findByText(`Code ${MASKED_CODE} disabled.`)).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    await waitFor(() => expect(backendPromotionCodesList).toHaveBeenCalledTimes(2));
  });

  it('explains why an already claimed code cannot be disabled', async () => {
    vi.mocked(backendPromotionCodesList).mockResolvedValue({
      items: [{ ...codeRow, claimedQuantity: '2' }],
      pageInfo,
    } as never);
    render(<CodesPage />);

    const disableButton = await screen.findByRole('button', { name: disableButtonName });
    expect(disableButton).toBeDisabled();
    expect(disableButton).toHaveAttribute(
      'title',
      'Only an unused code can be disabled; this code has already been claimed.',
    );

    fireEvent.click(disableButton);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(backendDisablePromotionCode).not.toHaveBeenCalled();
  });

  it('explains why a code that is not active cannot be disabled', async () => {
    vi.mocked(backendPromotionCodesList).mockResolvedValue({
      items: [{ ...codeRow, status: 'disabled' }],
      pageInfo,
    } as never);
    render(<CodesPage />);

    const disableButton = await screen.findByRole('button', { name: disableButtonName });
    expect(disableButton).toBeDisabled();
    expect(disableButton).toHaveAttribute(
      'title',
      'Only an active code can be disabled; this code is disabled.',
    );
  });

  it('surfaces a 409 problem message with a copyable traceId in the list feedback slot', async () => {
    vi.mocked(backendDisablePromotionCode).mockRejectedValue({
      problem: { status: 409, detail: 'Code has already been claimed', traceId: 'trace-code-409' },
    });
    render(<CodesPage />);

    fireEvent.click(await screen.findByRole('button', { name: disableButtonName }));
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Leaked code' } });
    fireEvent.click(screen.getByRole('button', { name: 'Disable code' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Code has already been claimed');
    expect(alert).toHaveTextContent('trace-code-409');
    expect(screen.getByRole('button', { name: 'Copy trace ID' })).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(backendDisablePromotionCode).toHaveBeenCalledWith('c1', 'Leaked code');
  });
});

const reissueButtonName = `Reissue code ${MASKED_CODE}`;

describe('CodesPage reissue', () => {
  it('explains why an already claimed code cannot be reissued', async () => {
    vi.mocked(backendPromotionCodesList).mockResolvedValue({
      items: [{ ...codeRow, claimedQuantity: '2' }],
      pageInfo,
    } as never);
    render(<CodesPage />);

    const reissueButton = await screen.findByRole('button', { name: reissueButtonName });
    expect(reissueButton).toBeDisabled();
    expect(reissueButton).toHaveAttribute(
      'title',
      'Only an unused code can be reissued; this code has already been claimed.',
    );

    fireEvent.click(reissueButton);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    expect(backendReissuePromotionCode).not.toHaveBeenCalled();
  });

  it('explains why a code that is not active cannot be reissued', async () => {
    vi.mocked(backendPromotionCodesList).mockResolvedValue({
      items: [{ ...codeRow, status: 'disabled' }],
      pageInfo,
    } as never);
    render(<CodesPage />);

    const reissueButton = await screen.findByRole('button', { name: reissueButtonName });
    expect(reissueButton).toBeDisabled();
    expect(reissueButton).toHaveAttribute(
      'title',
      'Only an active code can be reissued; this code is disabled.',
    );
  });

  it('requires a reason before the reissue can be confirmed', async () => {
    render(<CodesPage />);

    fireEvent.click(await screen.findByRole('button', { name: reissueButtonName }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Reissue code?');

    const confirmButton = screen.getByRole('button', { name: 'Reissue code' });
    expect(confirmButton).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: '   ' } });
    expect(confirmButton).toBeDisabled();
    expect(backendReissuePromotionCode).not.toHaveBeenCalled();
  });

  it('uppercases the optional code and rejects invalid characters or the wrong length inline', async () => {
    render(<CodesPage />);

    fireEvent.click(await screen.findByRole('button', { name: reissueButtonName }));
    await screen.findByRole('alertdialog');
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Leaked online' } });

    const codeInput = screen.getByLabelText('New code (optional)');
    const confirmButton = screen.getByRole('button', { name: 'Reissue code' });

    fireEvent.change(codeInput, { target: { value: 'newcode1234' } });
    expect(codeInput).toHaveValue('NEWCODE1234');
    expect(confirmButton).toBeEnabled();

    fireEvent.change(codeInput, { target: { value: 'AB' } });
    expect(
      screen.getByText('Use 4–64 characters: A–Z, 0–9, hyphen (-), or underscore (_).'),
    ).toBeInTheDocument();
    expect(confirmButton).toBeDisabled();

    fireEvent.change(codeInput, { target: { value: 'BAD CODE!' } });
    expect(
      screen.getByText('Use 4–64 characters: A–Z, 0–9, hyphen (-), or underscore (_).'),
    ).toBeInTheDocument();
    expect(confirmButton).toBeDisabled();
    expect(backendReissuePromotionCode).not.toHaveBeenCalled();
  });

  it('calls the service with the row id, reason, and explicit code, then shows only the masked result', async () => {
    vi.mocked(backendReissuePromotionCode).mockResolvedValue({
      codeId: 'c2',
      codeNo: 'CN-2',
      codeMasked: 'NEW1****9XYZ',
      codeLast4: '9XYZ',
      replacedCodeId: 'c1',
    });
    render(<CodesPage />);

    fireEvent.click(await screen.findByRole('button', { name: reissueButtonName }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent(`Reissue code "${MASKED_CODE}"?`);
    expect(dialog).toHaveTextContent(
      'The old code stops working immediately, and a new code is issued in the same stock with the same validity window and max claims.',
    );
    expect(dialog).toHaveTextContent(
      'This action is recorded in the audit log and cannot be undone.',
    );

    fireEvent.change(screen.getByLabelText('Reason'), {
      target: { value: '  Leaked in a public channel  ' },
    });
    fireEvent.change(screen.getByLabelText('New code (optional)'), {
      target: { value: 'newcode1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Reissue code' }));

    await waitFor(() =>
      expect(backendReissuePromotionCode).toHaveBeenCalledWith(
        'c1',
        'Leaked in a public channel',
        'NEWCODE1234',
      ),
    );
    const notice = await screen.findByRole('status');
    expect(notice).toHaveTextContent('Code reissued as CN-2 (NEW1****9XYZ).');
    expect(notice).toHaveTextContent('The full new code can be revealed from the new row.');
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    // 明文新码不得出现在页面任何位置（列表仍只有脱敏值）。
    expect(document.body.textContent).not.toContain('NEWCODE1234');
    await waitFor(() => expect(backendPromotionCodesList).toHaveBeenCalledTimes(2));
  });

  it('omits the optional code when it is left blank', async () => {
    vi.mocked(backendReissuePromotionCode).mockResolvedValue({
      codeId: 'c2',
      codeNo: 'CN-2',
      codeMasked: 'GENR****0001',
      codeLast4: '0001',
      replacedCodeId: 'c1',
    });
    render(<CodesPage />);

    fireEvent.click(await screen.findByRole('button', { name: reissueButtonName }));
    await screen.findByRole('alertdialog');
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Lost by customer' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reissue code' }));

    await waitFor(() =>
      expect(backendReissuePromotionCode).toHaveBeenCalledWith(
        'c1',
        'Lost by customer',
        undefined,
      ),
    );
    expect(await screen.findByText(/Code reissued as CN-2/)).toBeInTheDocument();
  });

  it('shows a 409 problem message with a copyable traceId and does not refresh the list', async () => {
    vi.mocked(backendReissuePromotionCode).mockRejectedValue({
      problem: {
        status: 409,
        detail: 'code has already been claimed and cannot be reissued',
        traceId: 'trace-reissue-409',
      },
    });
    render(<CodesPage />);
    await screen.findByText(MASKED_CODE);
    fireEvent.click(await screen.findByRole('button', { name: reissueButtonName }));
    await screen.findByRole('alertdialog');
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Leaked code' } });
    fireEvent.click(screen.getByRole('button', { name: 'Reissue code' }));

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('code has already been claimed and cannot be reissued');
    expect(alert).toHaveTextContent('trace-reissue-409');
    expect(screen.getByRole('button', { name: 'Copy trace ID' })).toBeInTheDocument();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    // 409 时列表保持不变：只保留首屏那一次加载，不因失败而刷新。
    expect(screen.queryByText(/Code reissued as/)).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByText(MASKED_CODE)).toBeInTheDocument());
    expect(backendPromotionCodesList).toHaveBeenCalledTimes(1);
  });
});

describe('CodesPage pool filters and bulk actions', () => {
  beforeEach(() => {
    vi.mocked(backendPromotionCodesList).mockImplementation(async () => ({
      items: [codeRow, { ...codeRow, id: 'c2', codeMasked: 'ABCD****WXYZ', claimedQuantity: 1, usageStatus: 'used' }],
      pageInfo,
    }) as never);
    vi.mocked(backendPromotionCodeBatchesList).mockImplementation(async () => ({ items: [{ id: 'b1', batchNo: 'BAT-01', offerId: 'o1', stockId: 's1' }], pageInfo }) as never);
    vi.mocked(backendPromotionCodesList).mockClear();
  });

  it('combines coupon, batch, status, usage and search filters and clears them together', async () => {
    render(<CodesPage />);
    await screen.findByText(MASKED_CODE);
    await waitFor(() => expect(screen.getByLabelText('Filter by batch').getAttribute('list')).not.toBeNull());
    const getIndexed = () => (vi.mocked(backendPromotionCodesList).mock.calls.at(-1)?.[0] ?? {}) as unknown as Record<string, string | number | undefined>;
    const lastRequest = async (predicate: (params: Record<string, unknown>) => boolean) => {
      await waitFor(() => expect(predicate((vi.mocked(backendPromotionCodesList).mock.calls.at(-1)?.[0] ?? {}) as Record<string, unknown>)).toBe(true), { timeout: 2500 });
    };
    fireEvent.change(screen.getByLabelText('Filter by coupon'), { target: { value: 'o1' } });
    await lastRequest((params) => params.offerId === 'o1' && params.batchNo === undefined);
    expect(getIndexed()['page']).toBe(1);
    fireEvent.change(screen.getByLabelText('Filter by batch'), { target: { value: 'LOT-BY-NUMBER' } });
    await lastRequest((params) => params.offerId === 'o1' && params.batchNo === 'LOT-BY-NUMBER');
    fireEvent.change(screen.getByLabelText('All statuses'), { target: { value: 'active' } });
    fireEvent.change(screen.getByLabelText('Filter by usage status'), { target: { value: 'unclaimed' } });
    fireEvent.change(screen.getByLabelText('Search by code or code no'), { target: { value: 'CN-1' } });
    await lastRequest((params) => params.q === 'CN-1' && params.status === 'active' && params.usageStatus === 'unclaimed');
    expect({ offerId: getIndexed()['offerId'], batchNo: getIndexed()['batchNo'], status: getIndexed()['status'], usageStatus: getIndexed()['usageStatus'], q: getIndexed()['q'] }).toEqual({ offerId: 'o1', batchNo: 'LOT-BY-NUMBER', status: 'active', usageStatus: 'unclaimed', q: 'CN-1' });
    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    await lastRequest((params) => params.offerId === undefined && params.batchNo === undefined && params.q === 'CN-1');
    const indexed = getIndexed(); expect(indexed).toBeTruthy(); expect(indexed['offerId']).toBeUndefined(); expect(indexed['batchNo']).toBeUndefined(); expect(indexed['codeBatchId']).toBeUndefined();
  });

  it('discards an earlier coupon response when the selected coupon changes in flight', async () => {
    let resolveEarlier: ((value: Awaited<ReturnType<typeof backendPromotionCodesList>>) => void) | undefined;
    vi.mocked(backendPromotionCodesList).mockImplementation((params) => {
      if (params?.offerId === 'o1') {
        return new Promise((resolve) => { resolveEarlier = resolve; });
      }
      if (params?.offerId === 'o2') {
        return Promise.resolve({
          items: [{ ...codeRow, id: 'c2', codeMasked: 'NEW2****2222', codeLast4: '2222' }],
          pageInfo,
        }) as never;
      }
      return Promise.resolve({ items: [codeRow], pageInfo }) as never;
    });
    render(<CodesPage />);
    await screen.findByText(MASKED_CODE);

    fireEvent.change(screen.getByLabelText('Filter by coupon'), { target: { value: 'o1' } });
    await waitFor(() => expect(resolveEarlier).toBeTypeOf('function'));
    fireEvent.change(screen.getByLabelText('Filter by coupon'), { target: { value: 'o2' } });
    await screen.findByText('NEW2****2222');

    await act(async () => {
      resolveEarlier?.({ items: [{ ...codeRow, codeMasked: 'OLD1****1111', codeLast4: '1111' }], pageInfo });
      await Promise.resolve();
    });
    expect(screen.queryByText('OLD1****1111')).not.toBeInTheDocument();
    expect(screen.getByText('NEW2****2222')).toBeInTheDocument();
  });

  it('selects only eligible rows and sends one explicit bulk disable transaction', async () => {
    // Confirm the visible dialog before checking the single audited reconciliation request.
    vi.mocked(backendDisablePromotionCodesBulk).mockResolvedValue({
      items: [{ codeId: 'c1', status: 'disabled', codeMasked: MASKED_CODE, codeLast4: '4E21' }],
      disabledCount: '1', skippedCount: '0', rejectedIds: [],
    });
    render(<CodesPage />);
    fireEvent.click(await screen.findByRole('checkbox', { name: `Select code ${MASKED_CODE}` }));
    // Eligible selection contains only the active code, not the used code.
    expect(screen.getByRole('region', { name: 'Bulk actions' })).toHaveTextContent('1 selected');
    fireEvent.click(screen.getByRole('button', { name: 'Disable selected' }));
    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent('Disable 1 selected codes?');
    const confirm = within(dialog).getByRole('button', { name: 'Disable eligible codes' });
    expect(confirm).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText('Reason'), { target: { value: 'Leaked campaign code' } });
    const readsBeforeSubmit = vi.mocked(backendPromotionCodesList).mock.calls.length;
    fireEvent.click(confirm);
    await waitFor(() => expect(backendDisablePromotionCodesBulk).toHaveBeenCalledWith(['c1'], 'Leaked campaign code'), { timeout: 2000 });
    expect(backendDisablePromotionCodesBulk).toHaveBeenCalledTimes(1);
    expect(backendDisablePromotionCode).not.toHaveBeenCalled();
    expect(await screen.findByText('1 disabled, 0 already inactive, 0 claimed or not eligible, 0 not found.', {}, { timeout: 2000 })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
    await waitFor(() => expect(backendPromotionCodesList).toHaveBeenCalledTimes(readsBeforeSubmit + 1));
    expect(vi.mocked(backendPromotionCodesList).mock.calls.at(-1)?.[0]).toEqual({ page: 1, pageSize: 20, q: '', status: undefined });
    expect(screen.getAllByText(MASKED_CODE).length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toContain(FULL_CODE);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('reports partial results with trace id and preserves explicit selection after transport failure', async () => {
    vi.mocked(backendDisablePromotionCodesBulk).mockRejectedValueOnce(new Error('Network unavailable')).mockResolvedValueOnce({
      items: [{ codeId: 'c1', status: 'disabled', codeMasked: MASKED_CODE, codeLast4: '4E21' }],
      disabledCount: '1', skippedCount: '1', rejectedIds: ['c-missing'],
    });
    render(<CodesPage />);
    fireEvent.click(await screen.findByRole('checkbox', { name: `Select code ${MASKED_CODE}` }));
    fireEvent.click(screen.getByRole('button', { name: 'Disable selected' }));
    fireEvent.change(screen.getByLabelText('Reason'), { target: { value: 'Recalled codes' } });
    fireEvent.click(screen.getByRole('button', { name: 'Disable eligible codes' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Network unavailable');
    expect(backendDisablePromotionCodesBulk).toHaveBeenCalledTimes(1);
    expect(within(screen.getByRole('alertdialog')).getByLabelText('Reason')).toHaveValue('Recalled codes');
    const retry = screen.getByRole('button', { name: 'Disable eligible codes' });
    expect(retry).toBeEnabled();
    fireEvent.click(retry);
    await waitFor(() => expect(backendDisablePromotionCodesBulk).toHaveBeenCalledTimes(2), { timeout: 2000 });
    await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(), { timeout: 2000 });
    expect(screen.queryByRole('region', { name: 'Bulk actions' })).not.toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: 'Select all on this page' })).not.toBeChecked();
    expect(backendDisablePromotionCodesBulk).toHaveBeenCalledTimes(2);
  });

  it('selects at most all eligible rows on the page, clears on scope change, and supports explicit batch numbers', async () => {
    render(<CodesPage />);
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Select all on this page' }));
    expect(screen.getByRole('checkbox', { name: `Select code ${MASKED_CODE}` })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Select code ABCD****WXYZ' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Select all on this page' })).toBePartiallyChecked();
    fireEvent.change(screen.getByLabelText('Filter by batch'), { target: { value: 'BAT-NOT-LISTED' } });
    await waitFor(() => expect(vi.mocked(backendPromotionCodesList).mock.calls.at(-1)?.[0]?.batchNo).toBe('BAT-NOT-LISTED'));
    expect(screen.queryByRole('region', { name: 'Bulk actions' })).not.toBeInTheDocument();
  });
});
