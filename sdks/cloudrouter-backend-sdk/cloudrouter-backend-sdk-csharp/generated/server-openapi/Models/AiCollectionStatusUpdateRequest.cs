using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AiCollectionStatusUpdateRequest
    {
        public string? Notes { get; set; }
        public string PublishStatus { get; set; }
    }
}
