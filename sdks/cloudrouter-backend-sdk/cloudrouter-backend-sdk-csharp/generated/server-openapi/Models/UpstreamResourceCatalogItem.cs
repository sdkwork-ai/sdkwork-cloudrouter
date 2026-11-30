using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamResourceCatalogItem
    {
        public string ApiEndpointCode { get; set; }
        public List<string> Capabilities { get; set; }
        public string Capability { get; set; }
        public string DisplayName { get; set; }
        public string ModalityCode { get; set; }
        public string ResourceCode { get; set; }
        public string ResourceType { get; set; }
        public string SortOrder { get; set; }
        public string VendorCode { get; set; }
    }
}
