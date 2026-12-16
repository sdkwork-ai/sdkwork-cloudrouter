using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpdateUpstreamAccountGroupTagRequest
    {
        public string? ColorToken { get; set; }
        public Dictionary<string, string>? LabelI18n { get; set; }
        public int? SortOrder { get; set; }
        public int? Status { get; set; }
        public string? TagCode { get; set; }
    }
}
