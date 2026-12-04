// @vitest-environment jsdom

/**
 * DOM-level regression for the 人员管理 department dialog.
 *
 * The block under test is the department create/edit form: it is now a shared
 * component, and the behaviour this page depends on is (a) the ancestor
 * breadcrumb above the form showing where the new department will land, and
 * (b) the parent selector still driving that breadcrumb.
 */

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    // Echo the key back so assertions target the key contract rather than copy.
    t: (key: string, options?: Record<string, unknown>) => {
      if (options && typeof options === 'object' && 'name' in options) {
        return `${key}:${String(options.name)}`;
      }
      return key;
    },
  }),
}));

import { CloudRouterIamPersonnelWorkspace } from './packages/sdkwork-cloudrouter-pc-admin-iam/src/personnel/PersonnelWorkspace';

const organizations = [{ organizationId: 'org-1', name: 'SDKWork' }];

const departments = [
  { departmentId: 'dept-root', name: '总部', code: 'hq' },
  { departmentId: 'dept-rnd', name: '研发中心', code: 'rnd', parentDepartmentId: 'dept-root' },
];

function createService() {
  return {
    iam: {
      departments: {
        create: vi.fn().mockResolvedValue({ departmentId: 'dept-new' }),
        delete: vi.fn().mockResolvedValue(undefined),
        list: vi.fn().mockResolvedValue({ items: departments }),
        update: vi.fn().mockResolvedValue({}),
      },
      organizationMemberships: {
        departments: { update: vi.fn().mockResolvedValue({}) },
        roster: {
          list: vi.fn().mockResolvedValue({ items: [], pageInfo: { totalItems: 0 } }),
        },
      },
      organizations: { list: vi.fn().mockResolvedValue({ items: organizations }) },
      roleBindings: { create: vi.fn(), delete: vi.fn() },
      roles: { list: vi.fn().mockResolvedValue({ items: [] }) },
    },
  };
}

afterEach(() => {
  cleanup();
});

describe('人员管理 department dialog', () => {
  it('shows the organization root in the breadcrumb when creating a top-level department', async () => {
    const service = createService();
    const { container } = render(
      <CloudRouterIamPersonnelWorkspace
        can={() => true}
        service={service as never}
      />,
    );

    await waitFor(() => expect(service.iam.organizations.list).toHaveBeenCalled());
    const createButton = await screen.findByRole('button', {
      name: /admin\.iam\.personnel\.newDepartment/,
    });
    fireEvent.click(createButton);

    // The shared form renders its breadcrumb with a stable data attribute.
    const path = await waitFor(() => {
      const element = container.ownerDocument.querySelector('[data-sdkwork-department-path]');
      expect(element).toBeTruthy();
      return element as HTMLElement;
    });
    expect(path.textContent).toContain('admin.iam.personnel.rootDepartment');
  });

  // Selecting a parent must move the breadcrumb, which is the whole point of
  // showing it: the operator sees the landing position before they submit.
  it('follows the parent selector in the breadcrumb', async () => {
    const service = createService();
    const { container } = render(
      <CloudRouterIamPersonnelWorkspace can={() => true} service={service as never} />,
    );

    fireEvent.click(
      await screen.findByRole('button', { name: /admin\.iam\.personnel\.newDepartment/ }),
    );
    await waitFor(() =>
      expect(container.ownerDocument.querySelector('[data-sdkwork-department-path]')).toBeTruthy(),
    );

    const parentSelect = await screen.findByLabelText(/admin\.iam\.personnel\.parentDepartment/);
    fireEvent.change(parentSelect, { target: { value: 'dept-rnd' } });

    await waitFor(() => {
      const text = container.ownerDocument.querySelector('[data-sdkwork-department-path]')?.textContent ?? '';
      expect(text).toContain('总部');
      expect(text).toContain('研发中心');
    });
  });
});
