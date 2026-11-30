using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamSupplierAuthMethodInput
    {
        public string AuthMethodCode { get; set; }
        public string AuthMethodName { get; set; }
        public string AuthType { get; set; }
        public Dictionary<string, string> ConfigSchema { get; set; }
        public int? Priority { get; set; }
        public Dictionary<string, object> RuntimeAuthConfig { get; set; }
        public int? Status { get; set; }
    }
}
