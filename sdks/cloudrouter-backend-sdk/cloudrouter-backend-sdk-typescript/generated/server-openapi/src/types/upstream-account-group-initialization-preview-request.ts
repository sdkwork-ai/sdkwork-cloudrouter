/** Upstream account group initialization preview request schema exposed by Cloud Router. */
export interface UpstreamAccountGroupInitializationPreviewRequest {
  /** Entries the operator already has. They are merged in, so models they removed stay removed and only unseen catalog models are added. */
  existingModels?: { models: string[]; vendorCode: string; }[] | null;
  /** Account-group type; candidate models are narrowed to this modality (llm lists only text models, mixed lists everything). Defaults to llm when absent. */
  groupType?: 'mixed' | 'llm' | 'image' | 'video' | 'audio' | 'music' | 'other';
  /** Vendors the operator selected. Their active catalog models are what the preview initializes. */
  vendorCodes: string[];
}
