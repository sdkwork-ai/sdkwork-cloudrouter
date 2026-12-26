import { lazy } from 'react';

const EnterpriseCenterHostElementContent = lazy(async () => {
  const module = await import('./enterpriseCenterHostElementContent.tsx');
  return { default: module.EnterpriseCenterHostElement };
});

export function EnterpriseCenterHostElement() {
  return <EnterpriseCenterHostElementContent />;
}
