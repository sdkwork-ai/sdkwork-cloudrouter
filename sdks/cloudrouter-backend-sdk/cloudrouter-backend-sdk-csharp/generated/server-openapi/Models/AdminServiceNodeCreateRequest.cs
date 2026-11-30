using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminServiceNodeCreateRequest
    {
        public string? BaseUrl { get; set; }
        public string? DeploymentProfile { get; set; }
        public string? Domain { get; set; }
        public List<string>? Domains { get; set; }
        public string? Ip { get; set; }
        public string Name { get; set; }
        public string? Remark { get; set; }
        public string? Status { get; set; }
    }
}
