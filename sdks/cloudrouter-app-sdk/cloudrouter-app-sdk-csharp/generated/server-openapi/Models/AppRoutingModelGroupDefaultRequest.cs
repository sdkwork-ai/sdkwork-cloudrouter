using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class AppRoutingModelGroupDefaultRequest
    {
        public string? AccountGroup { get; set; }
        public List<string>? AccountGroups { get; set; }
        public string? Modality { get; set; }
        public string? Model { get; set; }
        public string Scope { get; set; }
        public string? VendorCode { get; set; }
    }
}
