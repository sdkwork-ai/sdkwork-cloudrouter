/** Upstream account group initialization preview request schema exposed by Cloud Router. */
export interface UpstreamAccountGroupInitializationPreviewRequest {
  /** Entries the operator already has. They are merged in, so models they removed stay removed and only unseen catalog models are added. */
  existingModels?: { models: string[]; vendorCode: string; }[] | null;
  /** Group type field on upstream account group initialization preview request. */
  groupType?: 'mixed' | 'llm' | 'image' | 'video' | 'audio' | 'music' | 'other' | null;
  /** Vendors the operator selected. Their active catalog models are what the preview initializes. */
  vendorCodes: string[];
}
