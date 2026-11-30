using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AiCollectionRelease
    {
        public string CreatedAt { get; set; }
        public string Id { get; set; }
        public string ItemCount { get; set; }
        public string Name { get; set; }
        public string Notes { get; set; }
        public string PublishedAt { get; set; }
        public string PublishedBy { get; set; }
        public int ReleaseNo { get; set; }
        public string ReleaseStatus { get; set; }
    }
}
