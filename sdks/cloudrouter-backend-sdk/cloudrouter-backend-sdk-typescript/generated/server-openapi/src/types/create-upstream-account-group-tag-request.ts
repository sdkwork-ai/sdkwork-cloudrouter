/** Create upstream account group tag request schema exposed by Cloud Router. */
export interface CreateUpstreamAccountGroupTagRequest {
  /** Color token field on create upstream account group tag request. */
  colorToken?: 'emerald' | 'orange' | 'indigo' | 'red' | 'sky' | 'amber' | 'teal' | 'blue' | 'slate' | 'purple' | null;
  /** JSON object of locale to label, e.g. `{"zh-CN":"限时秒杀","en-US":"Flash sale"}`. */
  labelI18n: {};
  /** Sort order field on create upstream account group tag request. */
  sortOrder?: number | null;
  /** Status field on create upstream account group tag request. */
  status?: number | null;
  /** Stable code stored on the group (lowercase, `[a-z][a-z0-9_]{0,63}`). */
  tagCode: string;
}
