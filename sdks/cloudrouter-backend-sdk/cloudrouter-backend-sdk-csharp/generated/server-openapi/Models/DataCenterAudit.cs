using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class DataCenterAudit
    {
        public string Action { get; set; }
        public string Actor { get; set; }
        public string At { get; set; }
        public string Id { get; set; }
        public string Object { get; set; }
        public string Result { get; set; }
        public string RowCount { get; set; }
    }
}
