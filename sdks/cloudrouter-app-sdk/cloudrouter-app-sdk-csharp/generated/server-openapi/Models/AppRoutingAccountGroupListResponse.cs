using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.App.Models
{
    public class AppRoutingAccountGroupListResponse
    {
        public List<AppRoutingAccountGroup> Items { get; set; }
        public PageInfo PageInfo { get; set; }
    }
}
