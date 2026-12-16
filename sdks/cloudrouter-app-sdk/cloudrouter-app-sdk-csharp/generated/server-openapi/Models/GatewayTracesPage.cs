using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class GatewayTracesPage
    {
        public List<GatewayTrace> Items { get; set; }
        public PageInfo PageInfo { get; set; }
    }
}
