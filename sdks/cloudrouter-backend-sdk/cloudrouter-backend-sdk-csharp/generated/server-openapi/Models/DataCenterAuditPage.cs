using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class DataCenterAuditPage
    {
        public List<DataCenterAudit> Items { get; set; }
        public PageInfo PageInfo { get; set; }
    }
}
