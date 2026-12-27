using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class DefaultUpstreamAccountInitializationItem
    {
        public string AccountCode { get; set; }
        public string AccountName { get; set; }
        public List<string> GroupCodes { get; set; }
        public string Status { get; set; }
        public string SupplierCode { get; set; }
        public string SupplierType { get; set; }
        public string VendorCode { get; set; }
        public string VendorName { get; set; }
    }
}
