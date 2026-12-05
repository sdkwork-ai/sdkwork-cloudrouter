import { useCallback, useEffect, useRef } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

import { SdkworkIamPcEnterpriseCertification } from '@sdkwork/iam-pc-enterprise-certification';
import {
  sdkworkEnterpriseCertificationPcEnUsMessages,
  sdkworkEnterpriseCertificationPcZhCnMessages,
} from '@sdkwork/iam-pc-enterprise-certification/i18n';

import { useCloudRouterEnterpriseCertification } from './enterpriseCertificationHooks';

/**
 * The full-page enterprise certification flow.
 *
 * It is a sibling of the console branch rather than a child of it: the form is
 * the whole page, and the console chrome would fight its own header. Returning
 * goes back to the page that sent the applicant here (the user page, or the
 * token-plan purchase that needed a company), which the caller passes in the
 * `returnTo` query parameter.
 */
export function EnterpriseCertificationPage() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { controller } = useCloudRouterEnterpriseCertification();
  const resolvedOnce = useRef(false);

  const query = new URLSearchParams(window.location.search);
  const organizationId = query.get('organizationId') ?? '';
  const resubmit = query.get('resubmit') === 'true';
  const returnTo = query.get('returnTo') ?? '/console/user';

  const copy = useCallback(
    (key: string, fallback?: string) => {
      const bundle = i18n.language?.startsWith('zh')
        ? sdkworkEnterpriseCertificationPcZhCnMessages
        : sdkworkEnterpriseCertificationPcEnUsMessages;
      return t(key, fallback ?? bundle[key] ?? key);
    },
    [i18n.language, t],
  );

  // Without a target organization there is nothing to certify: send the visitor
  // back rather than rendering a form whose every request would 404.
  useEffect(() => {
    if (resolvedOnce.current) {
      return;
    }
    resolvedOnce.current = true;
    if (organizationId.length === 0) {
      navigate(returnTo, { replace: true });
    }
  }, [navigate, organizationId, returnTo]);

  return (
    <div className="min-h-dvh w-full bg-slate-50 px-4 py-6 dark:bg-[#121212] sm:px-6 sm:py-10">
      <div className="mx-auto w-full max-w-3xl">
        <button
          className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
          onClick={() => { navigate(returnTo, { replace: false }); }}
          type="button"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" />
          {copy('enterprise_certification.action.back', '返回')}
        </button>
        {organizationId.length > 0 ? (
          <SdkworkIamPcEnterpriseCertification
            controller={controller}
            onClose={() => { navigate(returnTo, { replace: false }); }}
            onNotify={(message, tone) => {
              if (tone === 'error') {
                // eslint-disable-next-line no-console
                console.error(`[enterprise-certification] ${message}`);
              }
            }}
            organizationId={organizationId}
            resubmit={resubmit}
            translate={copy}
          />
        ) : null}
      </div>
    </div>
  );
}
