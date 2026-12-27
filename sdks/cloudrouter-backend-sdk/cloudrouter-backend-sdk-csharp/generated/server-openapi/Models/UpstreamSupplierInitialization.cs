using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamSupplierInitialization
    {
        public int Created { get; set; }
        public int Skipped { get; set; }
        public int Total { get; set; }
        public int Updated { get; set; }
    }
}
