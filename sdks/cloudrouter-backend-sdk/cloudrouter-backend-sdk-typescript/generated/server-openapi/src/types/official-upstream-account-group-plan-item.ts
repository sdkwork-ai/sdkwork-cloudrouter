/** Official upstream account group plan item schema exposed by Cloud Router. */
export interface OfficialUpstreamAccountGroupPlanItem {
  /** Group code field on official upstream account group plan item. */
  groupCode: string;
  /** Group name field on official upstream account group plan item. */
  groupName: string;
  /** Group type field on official upstream account group plan item. */
  groupType: 'llm' | 'image' | 'video' | 'audio' | 'music' | 'other';
  /** Vendor code field on official upstream account group plan item. */
  vendorCode: string;
  /** Vendor name field on official upstream account group plan item. */
  vendorName: string;
}
