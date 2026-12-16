using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AiCollection
    {
        public AiCollectionCapabilityCounts CapabilityCounts { get; set; }
        public string CategoryId { get; set; }
        public string CategoryName { get; set; }
        public string CollectionKey { get; set; }
        public string CollectionKind { get; set; }
        public string CoverRef { get; set; }
        public string CreatedAt { get; set; }
        public string CreatedBy { get; set; }
        public string Description { get; set; }
        public bool Featured { get; set; }
        public string IconRef { get; set; }
        public string Id { get; set; }
        public string ItemCount { get; set; }
        public List<AiCollectionItem> Items { get; set; }
        public int LatestReleaseNo { get; set; }
        public string Name { get; set; }
        public string OwnerUserId { get; set; }
        public string PublishStatus { get; set; }
        public string PublishedAt { get; set; }
        public List<string> ScreenshotRefs { get; set; }
        public int SortOrder { get; set; }
        public string Status { get; set; }
        public string Summary { get; set; }
        public List<string> Tags { get; set; }
        public string UpdatedAt { get; set; }
        public string UpdatedBy { get; set; }
        public string Visibility { get; set; }
    }
}
