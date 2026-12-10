/** Create upstream account group tag request schema exposed by Cloud Router. */
export interface CreateUpstreamAccountGroupTagRequest {
  /** Color token field on create upstream account group tag request. */
  colorToken?: 'emerald' | 'orange' | 'indigo' | 'red' | 'sky' | 'amber' | 'teal' | 'blue' | 'slate' | 'purple';
  /** Label i18n field on create upstream account group tag request. */
  labelI18n: Record<string, string>;
  /** Sort order field on create upstream account group tag request. */
  sortOrder?: number;
  /** Status field on create upstream account group tag request. */
  status?: number;
  /** Tag code field on create upstream account group tag request. */
  tagCode: string;
}
