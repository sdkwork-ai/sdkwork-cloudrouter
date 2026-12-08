// 活动二维码弹窗契约：二维码内容、完整链接展示、复制与关闭行为。
// 运行：pnpm --filter @sdkwork/cloudrouter-pc-admin-marketing test
// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CampaignQrDialog } from './CampaignQrDialog';

const toDataUrlMock = vi.fn();

vi.mock('qrcode', () => ({
  toDataURL: (...args: unknown[]) => toDataUrlMock(...args),
}));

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

const writeTextMock = vi.fn().mockResolvedValue(undefined);

function renderDialog(onClose = vi.fn()) {
  render(
    <CampaignQrDialog
      campaignId="campaign-1"
      campaignName="双十二会员活动"
      campaignNo="CAM-1"
      onClose={onClose}
    />,
  );
  return onClose;
}

describe('CampaignQrDialog', () => {
  beforeEach(() => {
    toDataUrlMock.mockReset();
    toDataUrlMock.mockResolvedValue('data:image/png;base64,qr-image');
    writeTextMock.mockClear();
    Object.defineProperty(window.navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('renders the QR code from the absolute campaign link and prints the link below it', async () => {
    renderDialog();
    const expectedUrl = `${window.location.origin}/campaigns/campaign-1`;

    await waitFor(() => expect(toDataUrlMock).toHaveBeenCalledTimes(1));
    expect(toDataUrlMock.mock.calls[0][0]).toBe(expectedUrl);
    expect(await screen.findByAltText(expectedUrl)).toHaveAttribute(
      'src',
      'data:image/png;base64,qr-image',
    );
    expect(screen.getByLabelText('Campaign link')).toHaveValue(expectedUrl);
  });

  it('copies the complete link from the dialog', async () => {
    renderDialog();
    const expectedUrl = `${window.location.origin}/campaigns/campaign-1`;
    fireEvent.click(await screen.findByRole('button', { name: 'Copy' }));
    await waitFor(() => expect(writeTextMock).toHaveBeenCalledWith(expectedUrl));
    expect(await screen.findByText('Link copied')).toBeInTheDocument();
  });

  it('closes on Escape and on the close button', async () => {
    const onClose = renderDialog();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});
