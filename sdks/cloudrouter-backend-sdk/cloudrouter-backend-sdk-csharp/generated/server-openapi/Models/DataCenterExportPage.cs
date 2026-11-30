using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class DataCenterExportPage
    {
        public List<DataCenterExport> Items { get; set; }
        public PageInfo PageInfo { get; set; }
    }
}
