using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class AppRoutingModelGroupOption
    {
        public string GroupCode { get; set; }
        public string GroupId { get; set; }
        public string GroupName { get; set; }
        public bool IsDefault { get; set; }
        public bool Selected { get; set; }
    }
}
