using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class DataCenterExport
    {
        public string DatasetName { get; set; }
        public string ExpiresAt { get; set; }
        public string Id { get; set; }
        public string RequestedBy { get; set; }
        public string RowCount { get; set; }
        public string Status { get; set; }
    }
}
