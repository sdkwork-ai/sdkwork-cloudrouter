using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class AppRoutingRequestTraceListResponse
    {
        public List<AppRoutingRequestTrace> Items { get; set; }
        public PageInfo PageInfo { get; set; }
    }
}
