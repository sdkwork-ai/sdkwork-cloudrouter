using System;
using System.Collections.Generic;
using System.Text.Json.Serialization;

namespace Sdkwork.CloudRouter.Backend.Models
{
    public class AdminModelLimitCreateRequest
    {
        public string AccountGroup { get; set; }
        public string Model { get; set; }
        public double Rpm { get; set; }
        public string Tpm { get; set; }
    }
}
