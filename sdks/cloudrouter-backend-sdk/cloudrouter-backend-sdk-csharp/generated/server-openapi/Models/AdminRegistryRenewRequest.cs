using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminRegistryRenewRequest
    {
        public int? LeaseTtlSeconds { get; set; }
    }
}
