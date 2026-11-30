using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class OfficialPricingRefreshResponse
    {
        public string CatalogVersion { get; set; }
        public bool Changed { get; set; }
        public int DeprecatedPriceSettingCount { get; set; }
        public string Mode { get; set; }
        public int ModelCount { get; set; }
        public int PriceBookCount { get; set; }
        public int PriceCount { get; set; }
        public int RateCount { get; set; }
        public int RemovedPriceSettingCount { get; set; }
        public int RestoredPriceSettingCount { get; set; }
        public string SnapshotId { get; set; }
        public string Source { get; set; }
        public string SyncRunId { get; set; }
        public bool Synced { get; set; }
        public int VendorCount { get; set; }
    }
}
