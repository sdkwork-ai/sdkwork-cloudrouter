using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class DataCenterTable
    {
        public int ColumnCount { get; set; }
        public string Id { get; set; }
        public string Kind { get; set; }
        public string Name { get; set; }
        public string Owner { get; set; }
        public string RowCount { get; set; }
        public string UpdatedAt { get; set; }
    }
}
