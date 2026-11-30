using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamResourceEntitlement
    {
        public string GrantType { get; set; }
        public string Id { get; set; }
        public int Priority { get; set; }
        public string ResourceCode { get; set; }
        public string ResourceGroupCode { get; set; }
        public int Status { get; set; }
    }
}
