using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminDefaultRegionListResponse
    {
        public List<AdminDefaultRegionItem> Items { get; set; }
        public PageInfo PageInfo { get; set; }
    }
}
