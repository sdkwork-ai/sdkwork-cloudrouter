using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamAccountGroupInitializationPreviewRequest
    {
        public List<Dictionary<string, object>>? ExistingModels { get; set; }
        public string? GroupType { get; set; }
        public List<string> VendorCodes { get; set; }
    }
}
