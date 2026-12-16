using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class AppRoutingModelGroupDefault
    {
        public string AccountGroupCode { get; set; }
        public string AccountGroupId { get; set; }
        public string AccountGroupName { get; set; }
        public string Modality { get; set; }
        public string Model { get; set; }
        public int Priority { get; set; }
        public string Scope { get; set; }
        public string VendorCode { get; set; }
    }
}
