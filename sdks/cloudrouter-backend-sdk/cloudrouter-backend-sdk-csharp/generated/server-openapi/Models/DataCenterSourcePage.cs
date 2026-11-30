using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class DataCenterSourcePage
    {
        public List<DataCenterSource> Items { get; set; }
        public PageInfo PageInfo { get; set; }
    }
}
