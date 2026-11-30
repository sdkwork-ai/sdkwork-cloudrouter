using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class ExchangeRuleMutationRequest
    {
        public string Rate { get; set; }
        public string SourceAssetType { get; set; }
        public string? Status { get; set; }
        public string TargetAssetType { get; set; }
    }
}
