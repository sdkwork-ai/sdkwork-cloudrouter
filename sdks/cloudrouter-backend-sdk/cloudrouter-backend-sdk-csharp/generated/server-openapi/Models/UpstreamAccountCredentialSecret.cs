using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class UpstreamAccountCredentialSecret
    {
        public string AccountId { get; set; }
        public string AuthMethodCode { get; set; }
        public string CredentialName { get; set; }
        public string CredentialVersion { get; set; }
        public string Id { get; set; }
        public bool IsActive { get; set; }
        public string MaskedLabel { get; set; }
        public string Secret { get; set; }
        public int Status { get; set; }
    }
}
