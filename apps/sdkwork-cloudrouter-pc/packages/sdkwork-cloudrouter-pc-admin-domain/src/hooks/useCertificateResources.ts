/**
 * Remote reads of the certificate rows the certificate surfaces follow.
 *
 * Every certificate screen needs the same reads — the certificate itself, its
 * manual DNS-01 presentation, and its drive archive state — under the same
 * rules: bounded polling with a pause while the tab is hidden, one cancellation
 * path for both the timer and the request, and a TXT re-read after a release.
 * Keeping them here means the issuance dialog and the list hydrate the same rows
 * through the same code instead of each owning a variant.
 *
 * Nothing here decides what a certificate *means*; that stays in
 * `domainCertificateIssuance`. This module only moves bytes between the service
 * and a component's state.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { certificatePollStop } from '../domainCertificateIssuance';
import { domainCenterService } from '../domainService';
import type {
  DomainCertificate,
  DomainCertificateArchiveStatus,
  DomainCertificateChallengePresentation,
  DomainCertificateStatus,
  DomainHostname,
} from '../domainTypes';

/** Base interval between two order reads; it doubles up to the cap below. */
const ORDER_POLL_BASE_DELAY_MS = 2_000;
const ORDER_POLL_MAX_DELAY_MS = 15_000;
/** Poll ceiling of one follow, roughly five minutes at the slowest interval. */
export const CERTIFICATE_FOLLOW_MAX_ATTEMPTS = 40;
/** How many archive-state reads may be in flight at once for one list page. */
const ARCHIVE_READ_CONCURRENCY = 4;

function isAbortError(cause: unknown): boolean {
  return cause instanceof Error && cause.name === 'AbortError';
}

/** Bounded backoff; capped so a slow order still reports instead of stalling. */
export function orderPollDelay(attempt: number): number {
  return Math.min(ORDER_POLL_MAX_DELAY_MS, ORDER_POLL_BASE_DELAY_MS * 2 ** Math.max(0, attempt - 1));
}

/**
 * Resolves after `delayMs`, or rejects with `AbortError` when `signal` fires.
 *
 * Owned here rather than as a bare `setTimeout` so a cancellation stops the
 * timer and the request through one signal, and an unmounted component cannot
 * have a live timer resolve into it.
 */
export function abortableDelay(delayMs: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, delayMs);
    function onAbort(): void {
      clearTimeout(timer);
      reject(new DOMException('Aborted', 'AbortError'));
    }
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/** Whether the document is hidden, kept current through `visibilitychange`. */
export function useDocumentHidden(): boolean {
  const [hidden, setHidden] = useState(
    () => typeof document !== 'undefined' && document.hidden,
  );
  useEffect(() => {
    const update = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', update);
    return () => document.removeEventListener('visibilitychange', update);
  }, []);
  return hidden;
}

/** One clock for every countdown on the screen, re-rendering the host. */
export function useCountdownClock(intervalMs = 1_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(timer);
  }, [intervalMs]);
  return now;
}

/** A certificate status after which nothing on the server can change on its own. */
function isSettled(status: DomainCertificateStatus | undefined): boolean {
  return status === 'ACTIVE' || status === 'EXPIRED' || status === 'FAILED' || status === 'REVOKED';
}

export interface CertificateFollowResult {
  certificate: DomainCertificate | null;
  /** Replaces the followed certificate, for a refresh or a release. */
  setCertificate: (certificate: DomainCertificate | null) => void;
  /** How many order reads this follow has made, for a progress label. */
  attempt: number;
  /**
   * Restarts the poll budget and un-pauses it, for example after the operator
   * released a record or the dialog adopted an order it had parked.
   */
  restartPolling: () => void;
  stopReason: 'terminal' | 'awaitingOperator' | 'exhausted' | 'hidden' | 'aborted' | undefined;
}

/**
 * Follows one certificate until it cannot change on its own any more.
 *
 * `awaitingOperator` stops the loop while a manual order waits on a human: the
 * order cannot advance without the operator publishing a record, and polling it
 * only spends request budget. `onSettled` fires once when the follow reaches a
 * terminal status, which is what lets a list re-read its page.
 *
 * Starting a *new* follow is expressed by changing `certificate.id` (pass a
 * different certificate, or `null` then a new one); restarting the budget for
 * the same certificate is `restart()`.
 */
export function useCertificateFollow(input: {
  certificate: DomainCertificate | null;
  awaitingOperator: boolean;
  onSettled?: () => void;
}): CertificateFollowResult {
  const { awaitingOperator, onSettled } = input;
  // Derived during render rather than mirrored into an effect. A row replaces
  // itself on every successful read, and an effect keyed on the identity would
  // either restart the poll on each response or miss a genuinely new order.
  const [polled, setPolled] = useState<DomainCertificate | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [pollPaused, setPollPaused] = useState(false);
  const documentHidden = useDocumentHidden();
  const followedId = input.certificate?.id;

  const current = polled !== null && polled.id === followedId ? polled : input.certificate;
  const stop = current
    ? certificatePollStop({
        attempt,
        maxAttempts: CERTIFICATE_FOLLOW_MAX_ATTEMPTS,
        status: current.status,
        awaitingOperator: awaitingOperator || (pollPaused && !isSettled(current.status)),
        documentHidden,
        aborted: false,
      })
    : { stop: true, reason: undefined as CertificateFollowResult['stopReason'] };

  useEffect(() => {
    if (!current || stop.stop) {
      return;
    }
    const controller = new AbortController();
    let cancelled = false;
    const tick = async (): Promise<void> => {
      try {
        await abortableDelay(orderPollDelay(attempt), controller.signal);
        if (cancelled || document.hidden) {
          return;
        }
        const next = await domainCenterService.retrieveCertificate(current.id, {
          signal: controller.signal,
        });
        if (!cancelled) {
          setPolled(next);
          setAttempt((value) => value + 1);
        }
      } catch (cause) {
        if (!cancelled && !isAbortError(cause)) {
          setAttempt((value) => value + 1);
        }
      }
    };
    void tick();
    return () => {
      cancelled = true;
      controller.abort();
    };
    // The next read is exactly what `attempt` schedules; depending on the row
    // object would re-arm the timer on every response.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, current?.id, current?.status, documentHidden, stop.stop]);

  const settledStatus = current?.status;
  // Held in a ref so a list re-read callback that is not memoized cannot re-arm
  // this effect; the follow only reacts to the status it reaches.
  const onSettledRef = useRef(onSettled);
  onSettledRef.current = onSettled;
  useEffect(() => {
    if (settledStatus !== undefined && isSettled(settledStatus)) {
      onSettledRef.current?.();
    }
    // Fires on the transition into a terminal status, not on every render.
  }, [settledStatus]);

  const setCertificate = useCallback((next: DomainCertificate | null) => setPolled(next), []);
  const restartPolling = useCallback(() => {
    setAttempt(0);
    setPollPaused(false);
  }, []);

  return {
    certificate: current,
    setCertificate,
    attempt,
    restartPolling,
    stopReason: stop.reason,
  };
}

export interface CertificatePresentationResult {
  presentation: DomainCertificateChallengePresentation | null;
  error: unknown;
  reload: () => void;
}

/**
 * Reads the manual DNS-01 presentation of one order while it is still running.
 *
 * A managed certificate, or one that already reached a terminal status, has no
 * instruction to read. `revision` re-reads the same order — after a release, or
 * on the operator's refresh — without changing the subscription.
 */
export function useCertificatePresentation(input: {
  certificateId: string | undefined;
  status: DomainCertificateStatus | undefined;
  revision: number;
}): CertificatePresentationResult {
  const { certificateId, status, revision } = input;
  const [presentation, setPresentation] = useState<DomainCertificateChallengePresentation | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [localRevision, setLocalRevision] = useState(0);
  const effectiveRevision = revision + localRevision;

  useEffect(() => {
    if (!certificateId || status === undefined || isSettled(status)) {
      return;
    }
    const controller = new AbortController();
    let cancelled = false;
    domainCenterService
      .retrieveCertificateChallenges(certificateId, { signal: controller.signal })
      .then((next) => {
        if (!cancelled) {
          setPresentation(next);
          setError(null);
        }
      })
      .catch((cause: unknown) => {
        if (!cancelled && !isAbortError(cause)) {
          setError(cause);
        }
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [certificateId, status, effectiveRevision]);

  const reload = useCallback(() => setLocalRevision((value) => value + 1), []);
  return { presentation, error, reload };
}

/**
 * Reads which certificates currently have a manual order parked on a record.
 *
 * The list needs this for exactly one decision: whether a row's renewal is
 * waiting on the operator, which is the one state where "renew" must not simply
 * plan another order. Asking every row would be one request per row for a
 * condition only manual certificates can be in, so the caller narrows the set
 * first. A failure marks the certificate unknown rather than parked: claiming a
 * record is waiting when the read failed would send the operator looking for
 * instructions that may not exist.
 */
export function useCertificatePresentationReads(
  certificateIds: readonly string[],
): { awaiting: ReadonlySet<string>; refresh: () => void } {
  const [awaitingIds, setAwaitingIds] = useState<readonly string[]>([]);
  const [refreshToken, setRefreshToken] = useState(0);
  // Stands in for the id list: it changes exactly when that list does, so a
  // re-render with an equal list cannot restart the reads.
  const key = certificateIds.join('|');

  useEffect(() => {
    if (key.length === 0) {
      setAwaitingIds([]);
      return;
    }
    const ids = key.split('|');
    let cancelled = false;
    void Promise.allSettled(
      ids.map((id) => domainCenterService.retrieveCertificateChallenges(id)),
    ).then((results) => {
      if (cancelled) {
        return;
      }
      const parked: string[] = [];
      results.forEach((result, index) => {
        if (result.status !== 'fulfilled') {
          return;
        }
        const presentation = result.value;
        const manual = presentation.presentationMode === 'MANUAL';
        if (manual && presentation.presentationReleased !== true && presentation.items.length > 0) {
          parked.push(ids[index]);
        }
      });
      setAwaitingIds(parked);
    });
    return () => {
      cancelled = true;
    };
  }, [key, refreshToken]);

  const refresh = useCallback(() => setRefreshToken((token) => token + 1), []);
  // A Set rebuilt from the array so the table reads by membership, while the
  // array itself stays the state React can compare.
  const awaiting = useMemo(() => new Set(awaitingIds), [awaitingIds]);
  return { awaiting, refresh };
}

/** The drive archive state of one certificate, as its list row needs it. */
export interface CertificateArchiveRead {
  status?: DomainCertificateArchiveStatus;
  spaceId?: string;
  loading: boolean;
  error: unknown;
}

/** Failure of a `retrieve` call, which carries no `problem` payload. */
function isProblemDetailCarrying(cause: unknown): boolean {
  return typeof cause === 'object' && cause !== null && 'problem' in cause;
}

export interface CertificateArchiveTarget {
  id: string;
  status: DomainCertificateStatus;
}

/**
 * Hydrates the archive state of the certificates on one list page.
 *
 * The list endpoint on a control plane that has not been regenerated does not
 * answer with `archiveStatus`, so each row is hydrated from `retrieve` — which
 * is also what keeps the archive column honest instead of permanently "unknown".
 * Bounded concurrency keeps a 200-row page from opening 200 requests at once,
 * and a per-row failure only marks that row unknown; it never fails the list.
 */
export function useCertificateArchiveReads(
  targets: readonly CertificateArchiveTarget[],
): { reads: Record<string, CertificateArchiveRead>; refresh: () => void } {
  const [reads, setReads] = useState<Record<string, CertificateArchiveRead>>({});
  const [refreshToken, setRefreshToken] = useState(0);
  const key = targets.map((target) => target.id).join('|');

  useEffect(() => {
    if (targets.length === 0) {
      return;
    }
    let cancelled = false;
    setReads((current) => {
      const next: Record<string, CertificateArchiveRead> = {};
      for (const target of targets) {
        next[target.id] = current[target.id] ?? { loading: true, error: null };
      }
      return next;
    });
    const queue = [...targets];
    const run = async (): Promise<void> => {
      while (!cancelled && queue.length > 0) {
        const target = queue.shift();
        if (!target) {
          return;
        }
        try {
          const certificate = await domainCenterService.retrieveCertificate(target.id);
          if (cancelled) {
            return;
          }
          setReads((current) => ({
            ...current,
            [target.id]: {
              status: certificate.archiveStatus,
              spaceId: certificate.archiveSpaceId,
              loading: false,
              error: null,
            },
          }));
        } catch (cause: unknown) {
          if (cancelled) {
            return;
          }
          setReads((current) => ({
            ...current,
            [target.id]: { loading: false, error: isProblemDetailCarrying(cause) ? cause : null },
          }));
        }
      }
    };
    const workers = Array.from(
      { length: Math.min(ARCHIVE_READ_CONCURRENCY, targets.length) },
      () => run(),
    );
    void Promise.allSettled(workers);
    return () => {
      cancelled = true;
    };
    // `key` stands in for the target list: it changes exactly when the id set
    // does, so a re-render with an equal list does not restart the hydration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, refreshToken]);

  const refresh = useCallback(() => setRefreshToken((token) => token + 1), []);
  return { reads, refresh };
}

/**
 * The registered hostnames of every zone, offered as domain-field shortcuts.
 *
 * Best effort by design: the issuance flow needs no registered zone, so a
 * failure here costs the shortcuts and never the flow.
 */
export function useCertificateHostnameHints(zoneIds: readonly string[]): {
  hostnames: DomainHostname[];
  loading: boolean;
} {
  const [hostnames, setHostnames] = useState<DomainHostname[]>([]);
  const [loading, setLoading] = useState(false);
  // The key stands in for the zone list: it changes exactly when that list does,
  // so a resource hook that re-renders with a fresh array cannot loop the load.
  const zoneIdsKey = zoneIds.join('|');

  useEffect(() => {
    const ids = zoneIdsKey.length === 0 ? [] : zoneIdsKey.split('|');
    if (ids.length === 0) {
      setHostnames([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void Promise.allSettled(ids.map((zoneId) => domainCenterService.listAllHostnames(zoneId)))
      .then((results) => {
        if (cancelled) {
          return;
        }
        const collected: DomainHostname[] = [];
        for (const result of results) {
          if (result.status === 'fulfilled') {
            collected.push(...result.value);
          }
        }
        setHostnames(collected);
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [zoneIdsKey]);

  return { hostnames, loading };
}
