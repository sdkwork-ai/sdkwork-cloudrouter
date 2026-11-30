using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamAccountVerification
    {
        public string AccountId { get; set; }
        public string CredentialId { get; set; }
        public string EndpointId { get; set; }
        public string Id { get; set; }
        public string LatencyMs { get; set; }
        public string Message { get; set; }
        public int StatusCode { get; set; }
        public bool Success { get; set; }
        public string SupplierCode { get; set; }
        public string VerifiedAt { get; set; }
    }
}
