using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminRegistryRegistration
    {
        public string Endpoint { get; set; }
        public int ExpiresAtMs { get; set; }
        public string InstanceId { get; set; }
        public string LeaseId { get; set; }
    }
}
