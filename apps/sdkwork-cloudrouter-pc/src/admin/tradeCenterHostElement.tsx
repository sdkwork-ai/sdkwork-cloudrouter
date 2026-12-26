import { lazy } from 'react';

const TradeCenterHostElementContent = lazy(async () => {
  const module = await import('./tradeCenterHostElementContent.tsx');
  return { default: module.TradeCenterHostElement };
});

export function TradeCenterHostElement() {
  return <TradeCenterHostElementContent />;
}
