/** Upstream account group tag schema exposed by Cloud Router. */
export interface UpstreamAccountGroupTag {
  /** Color token field on upstream account group tag. */
  colorToken: 'emerald' | 'orange' | 'indigo' | 'red' | 'sky' | 'amber' | 'teal' | 'blue' | 'slate' | 'purple';
  /** Id field on upstream account group tag. */
  id: string;
  /** Label i18n field on upstream account group tag. */
  labelI18n: string;
  /** Sort order field on upstream account group tag. */
  sortOrder: number;
  /** Status field on upstream account group tag. */
  status: number;
  /** System field on upstream account group tag. */
  system: boolean;
  /** Tag code field on upstream account group tag. */
  tagCode: string;
  /** Updated at field on upstream account group tag. */
  updatedAt: string;
  /** Uuid field on upstream account group tag. */
  uuid: string;
  /** Version field on upstream account group tag. */
  version: string;
}
