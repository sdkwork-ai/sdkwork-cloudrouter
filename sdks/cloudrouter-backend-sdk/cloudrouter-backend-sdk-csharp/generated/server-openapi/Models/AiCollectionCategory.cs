using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AiCollectionCategory
    {
        public string CategoryCode { get; set; }
        public string CollectionCount { get; set; }
        public string CollectionKind { get; set; }
        public string CreatedAt { get; set; }
        public string Description { get; set; }
        public string IconRef { get; set; }
        public string Id { get; set; }
        public bool IsSystem { get; set; }
        public string Name { get; set; }
        public string ParentId { get; set; }
        public int SortOrder { get; set; }
        public string Status { get; set; }
        public string UpdatedAt { get; set; }
    }
}
