using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AiCollectionCreateRequest
    {
        public string? CategoryId { get; set; }
        public string? CollectionKey { get; set; }
        public string CollectionKind { get; set; }
        public string? CoverRef { get; set; }
        public string? Description { get; set; }
        public bool? Featured { get; set; }
        public string? IconRef { get; set; }
        public List<AiCollectionItemInput>? Items { get; set; }
        public string Name { get; set; }
        public List<string>? ScreenshotRefs { get; set; }
        public int? SortOrder { get; set; }
        public string? Summary { get; set; }
        public List<string>? Tags { get; set; }
        public string? Visibility { get; set; }
    }
}
